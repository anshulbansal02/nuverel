import type {
  CheckoutItem,
  CheckoutMethod,
  CheckoutRequest,
  CheckoutResult,
  CheckoutReview,
} from "./checkout";
import { findDeliveryQuote } from "../delivery/delivery-quote.server";
import type { OrderVerification } from "./order-verification.server";
import type { PaymentProvider } from "./payment-provider.server";
import { prepaidHoldSeconds, readPrepaidOrder } from "./prepaid-orders.server";

type OrderItem = CheckoutReview["items"][number] & { sku: string };
type CatalogItem = Omit<OrderItem, "quantity"> & { stock: number };

async function hash(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function prepareOrder(
  db: D1Database,
  pin: string,
  items: CheckoutItem[],
  method: CheckoutMethod,
) {
  const [delivery, { results }] = await Promise.all([
    findDeliveryQuote(db, pin),
    db
      .prepare(
        `SELECT v.id, p.name, v.sku, c.label AS colour, v.size_code AS size,
                v.stock_available AS stock, COALESCE(c.price_override_paise, p.base_price_paise) AS price
         FROM product_variants v JOIN product_colors c ON c.id = v.color_id
         JOIN products p ON p.id = c.product_id
         WHERE v.id IN (SELECT value FROM json_each(?))
           AND p.status = 'published' AND c.active = 1 AND v.active = 1
           AND EXISTS (
             SELECT 1 FROM product_media m JOIN product_media_variants mv ON mv.media_id = m.id
             WHERE m.product_id = p.id
           )`,
      )
      .bind(JSON.stringify(items.map(({ id }) => id)))
      .all<CatalogItem>(),
  ]);
  if (delivery.status !== "available" || (method === "cod" && !delivery.allowsCod)) {
    return { status: "deliveryUnavailable" } as const;
  }

  const catalog = new Map(results.map((item) => [item.id, item]));
  const available: OrderItem[] = [];
  const unavailable: string[] = [];
  for (const { id, quantity } of items) {
    const item = catalog.get(id);
    if (!item || item.stock < quantity) {
      unavailable.push(id);
    } else {
      const { stock: _stock, ...details } = item;
      available.push({ ...details, quantity });
    }
  }
  if (unavailable.length) return { status: "itemsUnavailable", items: unavailable } as const;

  const shipping = delivery.feePaise;
  const subtotal = available.reduce((sum, { price, quantity }) => sum + price * quantity, 0);
  const quote = await hash([
    pin,
    shipping,
    available.map(({ id, quantity, price }) => [id, quantity, price]),
    ...(method === "prepaid" ? [method] : []),
  ]);
  const review: CheckoutReview = {
    status: "reviewed",
    items: available.map(({ sku: _sku, ...item }) => item),
    subtotal,
    shipping,
    quote,
  };
  return { status: "ready", review, available } as const;
}

async function readOrderStatus(
  db: D1Database,
  request: Extract<CheckoutRequest, { action: "orderStatus" | "paymentStatus" }>,
  provider: PaymentProvider | null,
): Promise<CheckoutResult> {
  const order = await db
    .prepare(
      `SELECT id, reference, payment_method AS method, subtotal_paise + shipping_paise AS due
       FROM orders WHERE submission_key = ?`,
    )
    .bind(request.key)
    .first<{ id: string; reference: string; method: CheckoutMethod; due: number }>();
  if (!order) return { status: request.action === "paymentStatus" ? "invalid" : "orderNotFound" };
  const result =
    order.method === "cod"
      ? ({ status: "placed", reference: order.reference, due: order.due, method: "cod" } as const)
      : provider
        ? await readPrepaidOrder(db, provider, request.key, request.proof)
        : ({ status: "unavailable" } as const);
  if (result.status !== "placed") return result;
  const { results: items } = await db
    .prepare("SELECT variant_id AS id, quantity FROM order_items WHERE order_id = ?")
    .bind(order.id)
    .all<CheckoutItem>();
  return { ...result, items };
}

export async function runCheckout(
  db: D1Database,
  request: CheckoutRequest,
  verifyNewOrder: (token: string) => Promise<OrderVerification>,
  provider: PaymentProvider | null,
): Promise<CheckoutResult> {
  if (request.action !== "place" && request.action !== "review") {
    return readOrderStatus(db, request, provider);
  }

  const prepaid = request.method === "prepaid";
  if (prepaid && !provider) return { status: "unavailable" };
  const items = [...request.items].sort((first, second) => first.id.localeCompare(second.id));
  if (request.action === "review") {
    const order = await prepareOrder(db, request.pin, items, request.method);
    return order.status === "ready" ? order.review : order;
  }

  const { address, key, quote } = request;
  const submissionHash = await hash({
    address,
    quote,
    items,
    ...(prepaid ? { method: request.method } : {}),
  });
  async function findSubmission(): Promise<CheckoutResult | null> {
    const order = await db
      .prepare(
        `SELECT reference, submission_hash AS hash, subtotal_paise + shipping_paise AS due
         FROM orders WHERE submission_key = ?`,
      )
      .bind(key)
      .first<{ reference: string; hash: string; due: number }>();
    if (!order) return null;
    if (order.hash !== submissionHash) return { status: "keyConflict" };
    return prepaid && provider
      ? readPrepaidOrder(db, provider, key)
      : { status: "placed", reference: order.reference, due: order.due };
  }

  const existing = await findSubmission();
  if (existing) return existing;
  const order = await prepareOrder(db, address.pin, items, request.method);
  if (order.status !== "ready") return (await findSubmission()) ?? order;
  if (order.review.quote !== quote) return (await findSubmission()) ?? order.review;
  const verification = await verifyNewOrder(request.verificationToken);
  if (verification !== "verified") return (await findSubmission()) ?? { status: verification };

  const id = crypto.randomUUID();
  const reference = crypto.randomUUID().replaceAll("-", "").toUpperCase();
  try {
    const orderInsert = db
      .prepare(
        `INSERT INTO orders
           (id, reference, submission_key, submission_hash, recipient_name, phone, address_line,
            city, region, pin, payment_method, subtotal_paise, shipping_paise, allocation_state, hold_expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        reference,
        key,
        submissionHash,
        address.name,
        address.phone,
        address.line,
        address.city,
        address.region,
        address.pin,
        request.method,
        order.review.subtotal,
        order.review.shipping,
        prepaid ? "held" : "committed",
        prepaid ? Math.floor(Date.now() / 1000) + prepaidHoldSeconds : null,
      );
    const itemInsert = db.prepare(
      `INSERT INTO order_items
         (order_id, variant_id, product_name, sku, colour, size, unit_price_paise, quantity)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    await db.batch([
      orderInsert,
      ...order.available.map((item) =>
        itemInsert.bind(
          id,
          item.id,
          item.name,
          item.sku,
          item.colour,
          item.size,
          item.price,
          item.quantity,
        ),
      ),
      ...(prepaid && provider
        ? [
            db
              .prepare("INSERT INTO payments (order_id, provider) VALUES (?, ?)")
              .bind(id, provider.id),
          ]
        : []),
    ]);
  } catch (error) {
    const saved = await findSubmission();
    if (saved) return saved;
    if (error instanceof Error && /checkout_(delivery|item)_changed/.test(error.message)) {
      const refreshed = await prepareOrder(db, address.pin, items, request.method);
      return refreshed.status === "ready" ? refreshed.review : refreshed;
    }
    throw error;
  }
  return prepaid && provider
    ? readPrepaidOrder(db, provider, key)
    : { status: "placed", reference, due: order.review.subtotal + order.review.shipping };
}
