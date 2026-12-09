import type { PaymentProvider } from "../checkout/payment-provider.server";
import { shipmentEligibleOrder } from "../shipping/shipment-booking.server";
import { refundRetryLimit } from "./cancellation-refunds.server";
import type { OrderQueue, PackingQueue } from "./order-queue";

const pageSize = 25;
const refundableReview = `p.status = 'review' AND o.allocation_state = 'released'
  AND p.provider_session_id IS NOT NULL AND p.provider_payment_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM payment_events e WHERE e.order_id = o.id
    AND (e.provider_payment_id <> p.provider_payment_id OR e.captured_amount_paise <> o.total_paise))`;
const confirmedRefund = `EXISTS (SELECT 1 FROM refunds r WHERE r.order_id = o.id
  AND r.provider = p.provider AND r.provider_payment_id = p.provider_payment_id
  AND r.amount_paise = o.total_paise AND r.confirmed_at IS NOT NULL)`;
const refundableCancellation = `EXISTS (SELECT 1 FROM refunds r
  WHERE r.order_id = o.id AND r.reason = 'cancellation'
    AND r.provider = p.provider AND r.provider_payment_id = p.provider_payment_id)`;
const refundNeedsReview = `EXISTS (SELECT 1 FROM refunds r
  WHERE r.order_id = o.id AND r.reason = 'cancellation' AND r.confirmed_at IS NULL
    AND r.attempts >= ${refundRetryLimit})`;
const paymentStatus = `CASE WHEN o.payment_method = 'cod' AND c.state = 'cancelled' THEN 'codCancelled'
  WHEN o.payment_method = 'cod' THEN 'cod'
  WHEN (${refundableReview} OR ${refundableCancellation}) AND ${confirmedRefund} THEN 'refunded'
  WHEN p.status = 'review' THEN 'review'
  WHEN ${refundNeedsReview} THEN 'refundReview'
  WHEN ${refundableCancellation} THEN 'refundPending'
  ELSE COALESCE(p.status, 'review') END`;
const packingEligible = `s.state = 'booked' AND ${shipmentEligibleOrder}`;
const packingQueue = `CASE WHEN ${packingEligible} THEN
  CASE WHEN s.packed_at IS NULL THEN 'toPack' ELSE 'readyForPickup' END END`;

type OrderSummary = {
  reference: string;
  createdAt: number;
  totalPaise: number;
  payment:
    | "cod"
    | "codCancelled"
    | "pending"
    | "paid"
    | "expired"
    | "review"
    | "refunded"
    | "refundPending"
    | "refundReview";
  packing: PackingQueue | null;
  cancellation: "review" | "cancelled" | null;
};

export async function readOrders(db: D1Database, before?: string, queue?: OrderQueue) {
  const conditions = [];
  const parameters = [];
  if (queue === "cancellationReview") {
    conditions.push(`(c.state = 'review' OR
      (c.state = 'cancelled' AND (${paymentStatus}) IN ('review', 'refundReview')))`);
  } else if (queue) {
    conditions.push(`${packingQueue} = ?`);
    parameters.push(queue);
  }
  if (before) {
    conditions.push(
      "(o.created_at, o.reference) < (SELECT created_at, reference FROM orders WHERE reference = ?)",
    );
    parameters.push(before);
  }
  const query = `SELECT o.reference, unixepoch(o.created_at) AS createdAt,
       o.total_paise AS totalPaise,
       ${paymentStatus} AS payment, ${packingQueue} AS packing, c.state AS cancellation
    FROM orders o LEFT JOIN payments p ON p.order_id = o.id LEFT JOIN shipments s ON s.order_id = o.id
    LEFT JOIN order_cancellations c ON c.order_id = o.id
    ${conditions.length ? `WHERE ${conditions.join(" AND ")}` : ""}
    ORDER BY o.created_at DESC, o.reference DESC LIMIT ?`;
  const { results } = await db
    .prepare(query)
    .bind(...parameters, pageSize + 1)
    .all<OrderSummary>();

  return {
    orders: results.slice(0, pageSize),
    older: results.length > pageSize ? results[pageSize - 1]?.reference : undefined,
  };
}

type OrderDetails = Pick<
  OrderSummary,
  "reference" | "totalPaise" | "payment" | "packing" | "cancellation"
> & {
  packingStarted: number | null;
  recipient: string;
  phone: string;
  address: string;
  city: string;
  region: string;
  pin: string;
  shippingPaise: number;
  couponCode: string | null;
  discountPaise: number;
  canCheckRefund: 0 | 1;
  shipmentState: "booking" | "booked" | "review" | null;
  shipmentReview:
    | "missing_details"
    | "waybill_unavailable"
    | "booking_unconfirmed"
    | "order_changed"
    | null;
  trackingNumber: string | null;
};

type OrderItem = {
  sku: string;
  name: string;
  colour: string;
  size: string;
  quantity: number;
  unitPricePaise: number;
};

export async function readOrderDetails(db: D1Database, reference: string) {
  const [orders, items] = await db.batch([
    db
      .prepare(`SELECT o.reference, o.recipient_name AS recipient, o.phone, o.address_line AS address,
      o.city, o.region, o.pin, o.shipping_paise AS shippingPaise,
      o.total_paise AS totalPaise, o.coupon_code AS couponCode, o.discount_paise AS discountPaise,
      ${paymentStatus} AS payment, ${packingQueue} AS packing,
      CASE WHEN (${refundableReview} OR ${refundableCancellation}) AND NOT ${confirmedRefund} THEN 1 ELSE 0 END AS canCheckRefund,
      s.state AS shipmentState, s.review_reason AS shipmentReview, s.packing_started_at AS packingStarted,
      c.state AS cancellation,
      CASE WHEN s.state = 'booked' THEN s.waybill END AS trackingNumber
      FROM orders o LEFT JOIN payments p ON p.order_id = o.id
      LEFT JOIN shipments s ON s.order_id = o.id
      LEFT JOIN order_cancellations c ON c.order_id = o.id WHERE o.reference = ?`)
      .bind(reference),
    db
      .prepare(`SELECT i.sku, i.product_name AS name, i.colour, i.size, i.quantity,
      i.unit_price_paise AS unitPricePaise
      FROM orders o JOIN order_items i ON i.order_id = o.id WHERE o.reference = ?
      ORDER BY i.product_name, i.sku, i.variant_id`)
      .bind(reference),
  ]);
  const order = orders?.results[0] as OrderDetails | undefined;
  return order ? { ...order, items: items?.results as OrderItem[] } : undefined;
}

export async function updateShipmentPacking(
  db: D1Database,
  reference: string,
  action: "start" | "finish",
) {
  const timestamp = action === "start" ? "packing_started_at" : "packed_at";
  const condition = action === "start" ? "" : "AND s.packing_started_at IS NOT NULL";
  const [, confirmed] = await db.batch([
    db
      .prepare(`UPDATE shipments AS s SET ${timestamp} = unixepoch()
      WHERE s.${timestamp} IS NULL ${condition} AND s.order_id = (
        SELECT o.id FROM orders o WHERE o.reference = ? AND ${packingEligible}
      )`)
      .bind(reference),
    db
      .prepare(`SELECT 1 FROM orders o JOIN shipments s ON s.order_id = o.id
      WHERE o.reference = ? AND ${packingEligible} AND s.${timestamp} IS NOT NULL`)
      .bind(reference),
  ]);
  return confirmed?.results.length ? (action === "start" ? "started" : "packed") : "ineligible";
}

export async function reconcileOrderRefund(
  db: D1Database,
  provider: PaymentProvider,
  reference: string,
) {
  const order = await db
    .prepare(`SELECT p.provider_session_id AS sessionId,
    p.provider_payment_id AS paymentId, o.total_paise AS amountPaise,
    CASE WHEN ${confirmedRefund} THEN 1 ELSE 0 END AS refunded
    FROM orders o JOIN payments p ON p.order_id = o.id
    WHERE o.reference = ? AND p.provider = ? AND (${refundableReview} OR ${refundableCancellation})`)
    .bind(reference, provider.id)
    .first<{ sessionId: string; paymentId: string; amountPaise: number; refunded: number }>();
  if (!order) return "unconfirmed";
  if (order.refunded) return "refunded";

  const refund = await provider.readFullRefund(order);
  if (!refund) return "unconfirmed";

  const [, , confirmed] = await db.batch([
    db
      .prepare(`UPDATE refunds SET provider_refund_id = ?, confirmed_at = unixepoch()
      WHERE order_id = (SELECT id FROM orders WHERE reference = ?)
        AND reason = 'cancellation' AND confirmed_at IS NULL AND provider = ?
        AND provider_payment_id = ? AND amount_paise = ?
        AND (provider_refund_id IS NULL OR provider_refund_id = ?)`)
      .bind(refund.id, reference, provider.id, order.paymentId, refund.amountPaise, refund.id),
    db
      .prepare(`INSERT INTO refunds (provider, provider_refund_id, order_id,
    provider_payment_id, amount_paise, confirmed_at)
    SELECT p.provider, ?, o.id, p.provider_payment_id, o.total_paise, unixepoch()
    FROM orders o JOIN payments p ON p.order_id = o.id
    WHERE o.reference = ? AND p.provider = ? AND p.provider_session_id = ?
      AND p.provider_payment_id = ? AND o.total_paise = ? AND ${refundableReview}
      AND NOT ${refundableCancellation}
    ON CONFLICT (provider, provider_refund_id) DO NOTHING`)
      .bind(
        refund.id,
        reference,
        provider.id,
        order.sessionId,
        order.paymentId,
        refund.amountPaise,
      ),
    db
      .prepare(`SELECT 1 FROM orders o JOIN payments p ON p.order_id = o.id
      WHERE o.reference = ? AND (${refundableReview} OR ${refundableCancellation}) AND ${confirmedRefund}`)
      .bind(reference),
  ]);
  return confirmed?.results.length ? "refunded" : "unconfirmed";
}
