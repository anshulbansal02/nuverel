import type { ShipmentCarrier } from "../shipping/shipment-carrier.server";

export const recentOrderSeconds = 90 * 24 * 60 * 60;
const carrierRetrySeconds = 5 * 60;
const carrierLeaseSeconds = 30;

export const cancellableOrder = `o.closed_at IS NULL AND o.allocation_state = 'committed'
  AND (o.payment_method = 'cod' OR EXISTS (
    SELECT 1 FROM payments p WHERE p.order_id = o.id AND p.status = 'paid'
      AND p.provider_payment_id IS NOT NULL AND p.provider_session_id IS NOT NULL
  ))
  AND NOT EXISTS (
    SELECT 1 FROM order_invoices i WHERE i.order_id = o.id AND i.issued_on IS NOT NULL
  )
  AND NOT EXISTS (
    SELECT 1 FROM shipments s WHERE s.order_id = o.id AND s.packed_at IS NOT NULL
  )`;

function finishCancellation(db: D1Database, orderId: string) {
  return [
    db
      .prepare(`UPDATE orders SET allocation_state = 'released', closed_at = unixepoch()
      WHERE id = ? AND allocation_state = 'committed'
        AND EXISTS (SELECT 1 FROM order_cancellations c
          WHERE c.order_id = orders.id AND c.state = 'cancelled')`)
      .bind(orderId),
    db
      .prepare(`INSERT INTO refunds (provider, order_id, provider_payment_id, amount_paise, reason)
      SELECT p.provider, o.id, p.provider_payment_id, o.total_paise, 'cancellation'
      FROM orders o JOIN payments p ON p.order_id = o.id
      JOIN order_cancellations c ON c.order_id = o.id AND c.state = 'cancelled'
      WHERE o.id = ? AND p.status = 'paid'
      ON CONFLICT (order_id) WHERE reason = 'cancellation' DO NOTHING`)
      .bind(orderId),
    db.prepare("SELECT state FROM order_cancellations WHERE order_id = ?").bind(orderId),
  ];
}

type Cancellation = { state: "cancelled" | "review" };

export async function cancelShopperOrder(db: D1Database, userId: string, reference: string) {
  const orderId = await db
    .prepare(`SELECT o.id FROM orders o
    JOIN shopper_order_access a ON a.order_id = o.id WHERE o.reference = ? AND a.user_id = ?
    AND (o.closed_at IS NULL OR o.closed_at >= unixepoch() - ?)`)
    .bind(reference, userId, recentOrderSeconds)
    .first<string>("id");
  if (!orderId) return "ineligible";
  const [, , , result] = await db.batch<Cancellation>([
    db
      .prepare(`INSERT INTO order_cancellations (order_id, state, resolved_at)
      SELECT o.id, CASE WHEN s.order_id IS NULL THEN 'cancelled' ELSE 'review' END,
        CASE WHEN s.order_id IS NULL THEN unixepoch() END
      FROM orders o LEFT JOIN shipments s ON s.order_id = o.id
      WHERE o.id = ? AND ${cancellableOrder}
        AND EXISTS (SELECT 1 FROM shopper_order_access a WHERE a.order_id = o.id AND a.user_id = ?)
      ON CONFLICT (order_id) DO NOTHING`)
      .bind(orderId, userId),
    ...finishCancellation(db, orderId),
  ]);
  return result?.results[0]?.state ?? "ineligible";
}

export async function resolveShipmentCancellation(
  db: D1Database,
  reference: string,
  attemptAt?: number,
) {
  const orderId = await db
    .prepare("SELECT id FROM orders WHERE reference = ?")
    .bind(reference)
    .first<string>("id");
  if (!orderId) return "ineligible";
  const [, , , result] = await db.batch<Cancellation>([
    db
      .prepare(`UPDATE order_cancellations SET state = 'cancelled', resolved_at = unixepoch()
      WHERE order_id = ? AND state = 'review'
        AND CASE WHEN ? IS NOT NULL THEN carrier_attempted_at = ?
          ELSE carrier_attempted_at IS NULL OR carrier_attempted_at <= unixepoch() - ? END
        AND EXISTS (SELECT 1 FROM shipments s WHERE s.order_id = order_cancellations.order_id
          AND s.state IN ('booked', 'review') AND s.packed_at IS NULL)`)
      .bind(orderId, attemptAt ?? null, attemptAt ?? null, carrierLeaseSeconds),
    ...finishCancellation(db, orderId),
  ]);
  return result?.results[0]?.state === "cancelled" ? "cancelled" : "ineligible";
}

export async function processShipmentCancellations(db: D1Database, carrier: ShipmentCarrier) {
  const { results } = await db
    .prepare(`UPDATE order_cancellations
    SET carrier_attempted_at = unixepoch(), carrier_attempts = carrier_attempts + 1
    WHERE order_id IN (
      SELECT c.order_id FROM order_cancellations c JOIN shipments s ON s.order_id = c.order_id
      WHERE c.state = 'review' AND s.state IN ('booked', 'review') AND s.carrier = ?
        AND s.waybill IS NOT NULL AND s.packed_at IS NULL AND c.carrier_attempts < 3
        AND (c.carrier_attempted_at IS NULL OR c.carrier_attempted_at <= unixepoch() - ?)
      ORDER BY c.carrier_attempted_at, c.requested_at, c.order_id LIMIT 3
    )
    RETURNING (SELECT reference FROM orders WHERE id = order_cancellations.order_id) AS reference,
      (SELECT waybill FROM shipments s WHERE s.order_id = order_cancellations.order_id) AS waybill,
      carrier_attempted_at AS attemptAt`)
    .bind(carrier.id, carrierRetrySeconds)
    .all<{ reference: string; waybill: string; attemptAt: number }>();

  await Promise.all(
    results.map(async ({ reference, waybill, attemptAt }) => {
      if (await carrier.cancelBeforePickup(reference, waybill).catch(() => false)) {
        await resolveShipmentCancellation(db, reference, attemptAt);
      }
    }),
  );
}
