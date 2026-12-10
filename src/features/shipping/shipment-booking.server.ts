import type { ShipmentCarrier, ShipmentOrder } from "./shipment-carrier.server";

const batchSize = 3;
const claimSeconds = 120;
export const shipmentEligibleOrder = `o.closed_at IS NULL AND o.allocation_state = 'committed'
  AND NOT EXISTS (SELECT 1 FROM order_cancellations c WHERE c.order_id = o.id)
  AND (o.payment_method = 'cod' OR EXISTS (
    SELECT 1 FROM payments p WHERE p.order_id = o.id AND p.status = 'paid'
  ))`;

type Claim = { orderId: string; waybill: string | null; attemptedAt: number };
type ReviewReason =
  | "missing_details"
  | "waybill_unavailable"
  | "booking_unconfirmed"
  | "order_changed";

async function complete(db: D1Database, claim: Claim, reason?: ReviewReason) {
  await db
    .prepare(`UPDATE shipments SET state = ?, review_reason = ?,
      booked_at = CASE WHEN ? IS NULL THEN unixepoch() END
    WHERE order_id = ? AND state = 'booking' AND attempted_at = ?`)
    .bind(
      reason ? "review" : "booked",
      reason ?? null,
      reason ?? null,
      claim.orderId,
      claim.attemptedAt,
    )
    .run();
}

async function reconcile(
  db: D1Database,
  carrier: ShipmentCarrier,
  claim: Claim,
  reference: string,
  waybill: string,
) {
  const confirmed = await carrier.hasBooking(reference, waybill).catch(() => false);
  await complete(db, claim, confirmed ? undefined : "booking_unconfirmed");
}

async function bookShipment(db: D1Database, carrier: ShipmentCarrier, claim: Claim) {
  const order = await db
    .prepare(`SELECT o.id, o.reference, date(o.created_at) AS createdDate,
    invoice.number AS invoiceNumber, invoice.issued_on AS invoiceDate,
    o.recipient_name AS recipient, o.phone, o.address_line AS address, o.city, o.region, o.pin,
    o.payment_method AS method, o.total_paise AS totalPaise,
    (SELECT COALESCE(SUM(i.quantity), 0) FROM order_items i WHERE i.order_id = o.id) AS quantity
    FROM orders o LEFT JOIN order_invoices invoice ON invoice.order_id = o.id WHERE o.id = ?`)
    .bind(claim.orderId)
    .first<
      Omit<ShipmentOrder, "invoiceNumber" | "invoiceDate"> & {
        invoiceNumber: string | null;
        invoiceDate: string | null;
      }
    >();

  if (order && claim.waybill) {
    await reconcile(db, carrier, claim, order.reference, claim.waybill);
    return;
  }
  if (!order || !order.quantity || !order.invoiceNumber || !order.invoiceDate) {
    await complete(db, claim, "missing_details");
    return;
  }

  const waybill = await carrier.allocateWaybill().catch(() => null);
  if (!waybill) {
    await complete(db, claim, "waybill_unavailable");
    return;
  }

  const saved = await db
    .prepare(`UPDATE shipments SET waybill = ?
    WHERE order_id = ? AND state = 'booking' AND attempted_at = ? AND waybill IS NULL
    AND EXISTS (SELECT 1 FROM orders o WHERE o.id = shipments.order_id AND ${shipmentEligibleOrder})
    RETURNING order_id`)
    .bind(waybill, order.id, claim.attemptedAt)
    .first();
  if (!saved) {
    await complete(db, claim, "order_changed");
    return;
  }

  const confirmed = await carrier
    .book({ ...order, invoiceNumber: order.invoiceNumber, invoiceDate: order.invoiceDate }, waybill)
    .catch(() => false);
  if (confirmed) await complete(db, claim);
  else await reconcile(db, carrier, claim, order.reference, waybill);
}

export async function bookEligibleShipments(
  db: D1Database,
  carrier: ShipmentCarrier,
  bookFrom: string,
) {
  const { results: stale } = await db
    .prepare(`UPDATE shipments SET attempted_at = unixepoch()
    WHERE order_id IN (SELECT order_id FROM shipments WHERE carrier = ? AND state = 'booking'
      AND attempted_at <= unixepoch() - ? ORDER BY attempted_at, order_id LIMIT ?)
    RETURNING order_id AS orderId, waybill, attempted_at AS attemptedAt`)
    .bind(carrier.id, claimSeconds, batchSize)
    .all<Claim>();

  for (const claim of stale) {
    if (claim.waybill) await bookShipment(db, carrier, claim);
    else await complete(db, claim, "waybill_unavailable");
  }

  if (stale.length === batchSize) return;
  const { results: orders } = await db
    .prepare(`INSERT INTO shipments (order_id, carrier, pickup_location, state)
    SELECT o.id, ?, ?, 'booking' FROM order_invoices invoice JOIN orders o ON o.id = invoice.order_id
    WHERE invoice.issued_on IS NOT NULL AND o.created_at >= ? AND ${shipmentEligibleOrder}
    AND NOT EXISTS (SELECT 1 FROM shipments s WHERE s.order_id = o.id)
    ORDER BY invoice.recorded_at, o.id LIMIT ? ON CONFLICT (order_id) DO NOTHING
    RETURNING order_id AS orderId, waybill, attempted_at AS attemptedAt`)
    .bind(carrier.id, carrier.pickupLocation, bookFrom, batchSize - stale.length)
    .all<Claim>();
  for (const claim of orders) await bookShipment(db, carrier, claim);
}
