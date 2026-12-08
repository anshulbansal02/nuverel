import type { CheckoutItem, CheckoutRequest, CheckoutResult, CheckoutReview } from "./checkout";
import { findDeliveryQuote } from "../delivery/delivery-quote.server";
import type { OrderVerification } from "./order-verification.server";

type OrderItem = CheckoutReview["items"][number] & { sku: string };
type CatalogItem = Omit<OrderItem, "quantity"> & { stock: number };

async function hash(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function prepareOrder(db: D1Database, pin: string, items: CheckoutItem[]) {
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
  if (delivery.status !== "available" || !delivery.allowsCod) {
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

export async function runCheckout(
  db: D1Database,
  request: CheckoutRequest,
  verifyNewOrder: (token: string, submissionKey: string) => Promise<OrderVerification>,
): Promise<CheckoutResult> {
  const items = [...request.items].sort((first, second) => first.id.localeCompare(second.id));
  if (request.action === "review") {
    const order = await prepareOrder(db, request.pin, items);
    return order.status === "ready" ? order.review : order;
  }

  const { address, key, quote } = request;
  const submissionHash = await hash({ address, quote, items });
  async function findSubmission(): Promise<CheckoutResult | null> {
    const order = await db
      .prepare(
        `SELECT reference, submission_hash AS hash, subtotal_paise + shipping_paise AS due
         FROM orders WHERE submission_key = ?`,
      )
      .bind(key)
      .first<{ reference: string; hash: string; due: number }>();
    if (!order) return null;
    return order.hash === submissionHash
      ? { status: "placed", reference: order.reference, due: order.due }
      : { status: "keyConflict" };
  }

  const existing = await findSubmission();
  if (existing) return existing;
  const order = await prepareOrder(db, address.pin, items);
  if (order.status !== "ready") return (await findSubmission()) ?? order;
  if (order.review.quote !== quote) return (await findSubmission()) ?? order.review;
  const verification = await verifyNewOrder(request.verificationToken, key);
  if (verification !== "verified") return (await findSubmission()) ?? { status: verification };

  const id = crypto.randomUUID();
  const reference = crypto.randomUUID().replaceAll("-", "").toUpperCase();
  try {
    const orderInsert = db
      .prepare(
        `INSERT INTO orders
           (id, reference, submission_key, submission_hash, recipient_name, phone, address_line,
            city, region, pin, payment_method, subtotal_paise, shipping_paise)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'cod', ?, ?)`,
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
        order.review.subtotal,
        order.review.shipping,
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
    ]);
  } catch (error) {
    const saved = await findSubmission();
    if (saved) return saved;
    if (error instanceof Error && /checkout_(delivery|item)_changed/.test(error.message)) {
      const refreshed = await prepareOrder(db, address.pin, items);
      return refreshed.status === "ready" ? refreshed.review : refreshed;
    }
    throw error;
  }
  return { status: "placed", reference, due: order.review.subtotal + order.review.shipping };
}
