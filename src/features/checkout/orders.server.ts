import type {
  CheckoutItem,
  CheckoutMethod,
  CheckoutRequest,
  CheckoutResult,
  CheckoutReview,
} from "./checkout";
import { findDeliveryQuote } from "../delivery/delivery-quote.server";
import { shippingChargePaise } from "../delivery/delivery-quote";
import {
  calculateDiscount,
  couponTermsQuery,
  readCoupon,
} from "../coupons/coupon-discounts.server";
import type { OrderVerification } from "./order-verification.server";
import type { PaymentProvider } from "./payment-provider.server";
import { prepaidHoldSeconds, readPrepaidOrder } from "./prepaid-orders.server";
import { prepareCheckoutClaim } from "../guest-orders/checkout-proof.server";

type OrderItem = CheckoutReview["items"][number] & { sku: string; onSale: number };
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
  { method, coupon: code, phone }: { method: CheckoutMethod; coupon?: string; phone?: string },
  minimumAmountPaise: number,
) {
  const [delivery, { results }, coupon] = await Promise.all([
    findDeliveryQuote(db, pin),
    db
      .prepare(
        `SELECT v.id, p.name, v.sku, c.label AS colour, v.size_code AS size,
                v.stock_available AS stock, c.on_sale AS onSale,
                COALESCE(c.price_override_paise, p.base_price_paise) AS price
         FROM product_variants v JOIN product_colors c ON c.id = v.color_id
         JOIN products p ON p.id = c.product_id
         WHERE v.id IN (SELECT value FROM json_each(?))
           AND p.status = 'published' AND c.active = 1 AND v.active = 1
           AND EXISTS (
             SELECT 1 FROM product_media m JOIN product_media_renditions mv ON mv.media_id = m.id
             WHERE m.product_id = p.id
           )`,
      )
      .bind(JSON.stringify(items.map(({ id }) => id)))
      .all<CatalogItem>(),
    code ? readCoupon(db, code, phone) : null,
  ]);
  if (delivery.status === "unavailable") return { status: "unavailable" } as const;
  if (delivery.status !== "available") return { status: "deliveryUnavailable" } as const;
  if (method === "cod" && !delivery.allowsCod) return { status: "codUnavailable" } as const;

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

  const subtotal = available.reduce((sum, { price, quantity }) => sum + price * quantity, 0);
  const savings = coupon ? calculateDiscount(coupon, available) : null;
  const merchandise = subtotal - (savings?.discount ?? 0);
  const shipping = shippingChargePaise(delivery, merchandise);
  const total = merchandise + shipping;
  if (code && !savings) return { status: "couponUnavailable" } as const;
  if (total < minimumAmountPaise)
    return { status: code ? "couponUnavailable" : "paymentMinimum" } as const;
  const promotion = coupon && savings ? { terms: coupon, ...savings } : undefined;
  const quote = await hash([
    pin,
    delivery.state,
    shipping,
    available.map(({ id, quantity, price }) => [id, quantity, price]),
    ...(method === "prepaid" ? [method] : []),
    ...(promotion ? [promotion.terms.code, promotion.discount] : []),
    ...(promotion?.freeQuantities ? [[...promotion.freeQuantities]] : []),
  ]);
  const review: CheckoutReview = {
    status: "reviewed",
    items: available.map(({ sku: _sku, onSale: _onSale, ...item }) => ({
      ...item,
      freeQuantity: promotion?.freeQuantities?.get(item.id),
    })),
    subtotal,
    shipping,
    deliveryState: delivery.state.name,
    total,
    coupon: promotion ? { code: promotion.terms.code, discount: promotion.discount } : undefined,
    quote,
  };
  return { status: "ready", review, available, promotion, state: delivery.state } as const;
}

async function readOrderStatus(
  db: D1Database,
  request: Extract<CheckoutRequest, { action: "orderStatus" | "paymentStatus" }>,
  provider: PaymentProvider | null,
): Promise<CheckoutResult> {
  const order = await db
    .prepare(
      `SELECT id, reference, payment_method AS method, total_paise AS due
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
  checkoutDigest?: string,
): Promise<CheckoutResult> {
  if (request.action !== "place" && request.action !== "review") {
    return readOrderStatus(db, request, provider);
  }

  const prepaid = request.method === "prepaid";
  if (prepaid && !provider) return { status: "unavailable" };
  const minimumAmountPaise = prepaid ? (provider?.minimumAmountPaise ?? 0) : 0;
  const items = [...request.items].sort((first, second) => first.id.localeCompare(second.id));
  if (request.action === "review") {
    const order = await prepareOrder(db, request.pin, items, request, minimumAmountPaise);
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
        `SELECT reference, submission_hash AS hash, total_paise AS due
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
  const reviewInput = { method: request.method, coupon: request.coupon, phone: address.phone };
  const order = await prepareOrder(db, address.pin, items, reviewInput, minimumAmountPaise);
  if (order.status !== "ready") return (await findSubmission()) ?? order;
  if (order.review.quote !== quote) return (await findSubmission()) ?? order.review;
  const verification = await verifyNewOrder(request.verificationToken);
  if (verification !== "verified") return (await findSubmission()) ?? { status: verification };

  const id = crypto.randomUUID();
  const reference = crypto.randomUUID().replaceAll("-", "").toUpperCase();
  try {
    const { promotion } = order;
    // A failed guard violates the named discount constraint and rolls back the whole batch.
    const discountValue = promotion
      ? `CASE WHEN EXISTS (SELECT 1 FROM (${couponTermsQuery}) WHERE snapshot = ?)
          AND NOT EXISTS (
            SELECT 1 FROM json_each(?) expected
            JOIN product_variants v ON v.id = json_extract(expected.value, '$[0]')
            JOIN product_colors c ON c.id = v.color_id
            WHERE c.on_sale <> json_extract(expected.value, '$[1]')
          ) THEN ? ELSE -1 END`
      : "0";
    const orderInsert = db
      .prepare(
        `INSERT INTO orders
           (id, reference, submission_key, submission_hash, recipient_name, phone, address_line,
            city, region, delivery_state_code, pin, payment_method, subtotal_paise, shipping_paise, allocation_state,
            hold_expires_at, coupon_code, email, discount_paise)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${discountValue})`,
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
        order.state.name,
        order.state.code,
        address.pin,
        request.method,
        order.review.subtotal,
        order.review.shipping,
        prepaid ? "held" : "committed",
        prepaid ? Math.floor(Date.now() / 1000) + prepaidHoldSeconds : null,
        promotion?.terms.code ?? null,
        address.email ?? null,
        ...(promotion
          ? [
              promotion.terms.code,
              address.phone.slice(-10),
              promotion.terms.snapshot,
              JSON.stringify(order.available.map(({ id, onSale }) => [id, onSale])),
              promotion.discount,
            ]
          : []),
      );
    const itemInsert = db.prepare(
      `INSERT INTO order_items
         (order_id, variant_id, product_name, sku, colour, size, unit_price_paise, quantity, discount_paise, hsn_code)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, (
         SELECT p.hsn_code
         FROM product_variants v JOIN product_colors c ON c.id = v.color_id
         JOIN products p ON p.id = c.product_id
         WHERE v.id = ?2
       ))`,
    );
    await db.batch([
      orderInsert,
      ...(checkoutDigest ? [prepareCheckoutClaim(db, id, checkoutDigest)] : []),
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
          promotion?.lineDiscounts.get(item.id) ?? 0,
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
    if (
      error instanceof Error &&
      /checkout_(delivery|item)_changed|valid_order_discount/.test(error.message)
    ) {
      const refreshed = await prepareOrder(db, address.pin, items, reviewInput, minimumAmountPaise);
      return refreshed.status === "ready" ? refreshed.review : refreshed;
    }
    throw error;
  }
  return prepaid && provider
    ? readPrepaidOrder(db, provider, key)
    : { status: "placed", reference, due: order.review.total };
}
