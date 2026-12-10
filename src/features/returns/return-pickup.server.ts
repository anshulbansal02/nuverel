import type { ReturnPickupCarrier, ReturnShipment } from "../shipping/shipment-carrier.server";
import type { ReturnPickupAction } from "./return-pickup-schema";

const bookingLeaseSeconds = 120;
const deliveredReturn = `FROM order_returns r
  JOIN orders o ON o.id = r.order_id
  JOIN shipments outbound ON outbound.order_id = o.id AND outbound.delivered_at IS NOT NULL`;
const approvedReturn = `WHERE r.id = ? AND o.reference = ? AND o.closed_at IS NULL
  AND r.reviewed_at IS NOT NULL AND r.decline_message IS NULL AND r.closed_at IS NULL`;

export type ReturnPickupStatus = "ready" | "booking" | "review" | "booked";

export const returnPickupStatusSql = `CASE
  WHEN pickup.state = 'booked' THEN 'booked'
  WHEN pickup.state = 'booking' AND pickup.attempted_at > unixepoch() - ${bookingLeaseSeconds}
    THEN 'booking'
  WHEN pickup.waybill IS NOT NULL THEN 'review'
  ELSE 'ready' END`;

async function readPickup(db: D1Database, input: ReturnPickupAction) {
  return db
    .prepare(`SELECT pickup.carrier, pickup.waybill, ${returnPickupStatusSql} AS status
      FROM return_shipments pickup
      WHERE pickup.return_id IN (SELECT r.id ${deliveredReturn} ${approvedReturn})`)
    .bind(input.returnId, input.reference)
    .first<{ carrier: string; waybill: string | null; status: ReturnPickupStatus }>();
}

async function confirmPickup(db: D1Database, returnId: string, waybill: string) {
  await db
    .prepare(`UPDATE return_shipments SET state = 'booked', booked_at = unixepoch()
      WHERE return_id = ? AND waybill = ? AND state != 'booked'`)
    .bind(returnId, waybill)
    .run();
  return "booked" as const;
}

export async function manageReturnPickup(
  db: D1Database,
  carrier: ReturnPickupCarrier,
  input: ReturnPickupAction,
) {
  const existing = await readPickup(db, input);
  if (existing?.status === "booked" || existing?.status === "booking") return existing.status;
  const reference = `RETURN-${input.returnId}`;
  if (existing?.status === "review") {
    if (input.action !== "check" || existing.carrier !== carrier.id || !existing.waybill)
      return "review" as const;
    const confirmed = await carrier
      .hasReturnBooking(reference, existing.waybill)
      .catch(() => false);
    return confirmed ? confirmPickup(db, input.returnId, existing.waybill) : ("review" as const);
  }
  if (input.action !== "book") return existing?.status ?? ("ineligible" as const);

  const shipment = await db
    .prepare(`WITH items AS (
        SELECT x.return_id, SUM(x.quantity) AS quantity,
          SUM(i.unit_price_paise * x.quantity) AS totalPaise,
          CASE WHEN COUNT(*) = COUNT(i.hsn_code) THEN GROUP_CONCAT(DISTINCT i.hsn_code) END AS hsn
        FROM order_return_items x JOIN order_items i
          ON i.order_id = x.order_id AND i.variant_id = x.variant_id
        WHERE x.return_id = ? GROUP BY x.return_id
      )
      SELECT date(r.requested_at, 'unixepoch', '+05:30') AS createdDate,
        o.recipient_name AS recipient, o.phone, o.address_line AS address, o.city, o.region, o.pin,
        invoice.number AS invoiceNumber, invoice.issued_on AS invoiceDate,
        seller.gstin AS sellerGstin,
        items.quantity, items.totalPaise, items.hsn
      ${deliveredReturn}
      JOIN items ON items.return_id = r.id
      LEFT JOIN order_invoices invoice ON invoice.order_id = o.id
      LEFT JOIN seller_settings seller ON seller.id = 1
      ${approvedReturn}`)
    .bind(input.returnId, input.returnId, input.reference)
    .first<
      Omit<
        ReturnShipment,
        "reference" | "invoiceNumber" | "invoiceDate" | "sellerGstin" | "hsnCodes"
      > & {
        invoiceNumber: string | null;
        invoiceDate: string | null;
        sellerGstin: string | null;
        hsn: string | null;
      }
    >();
  if (!shipment) return "ineligible" as const;
  const { invoiceNumber, invoiceDate, sellerGstin, hsn } = shipment;
  if (!invoiceNumber || !invoiceDate || !sellerGstin || !hsn || !shipment.quantity)
    return "missingDetails" as const;
  if (shipment.totalPaise > carrier.maxValuePaise) return "parcelValue" as const;

  const attemptedAt = await db
    .prepare(`INSERT INTO return_shipments (return_id, carrier, return_location, state)
      SELECT r.id, ?, ?, 'booking' ${deliveredReturn} ${approvedReturn}
      ON CONFLICT (return_id) DO UPDATE SET
        carrier = excluded.carrier, return_location = excluded.return_location,
        attempted_at = excluded.attempted_at
      WHERE return_shipments.state = 'booking' AND return_shipments.waybill IS NULL
        AND return_shipments.attempted_at <= unixepoch() - ?
      RETURNING attempted_at`)
    .bind(carrier.id, carrier.returnLocation, input.returnId, input.reference, bookingLeaseSeconds)
    .first<number>("attempted_at");
  if (attemptedAt === null) return (await readPickup(db, input))?.status ?? ("ineligible" as const);

  const waybill = await carrier.allocateWaybill().catch(() => null);
  if (!waybill) {
    await db
      .prepare(`DELETE FROM return_shipments WHERE return_id = ? AND attempted_at = ?
        AND state = 'booking' AND waybill IS NULL`)
      .bind(input.returnId, attemptedAt)
      .run();
    return "waybillUnavailable" as const;
  }

  const saved = await db
    .prepare(`UPDATE return_shipments SET waybill = ?
      WHERE return_id = ? AND attempted_at = ? AND state = 'booking' AND waybill IS NULL
        AND EXISTS (SELECT 1 ${deliveredReturn} ${approvedReturn})
      RETURNING return_id`)
    .bind(waybill, input.returnId, attemptedAt, input.returnId, input.reference)
    .first();
  if (!saved) return (await readPickup(db, input))?.status ?? ("ineligible" as const);

  const booked = await carrier
    .bookReturn(
      { ...shipment, reference, invoiceNumber, invoiceDate, sellerGstin, hsnCodes: hsn.split(",") },
      waybill,
    )
    .catch(() => false);
  const confirmed =
    booked || (await carrier.hasReturnBooking(reference, waybill).catch(() => false));
  if (confirmed) return confirmPickup(db, input.returnId, waybill);

  await db
    .prepare(`UPDATE return_shipments SET state = 'review'
      WHERE return_id = ? AND waybill = ? AND state = 'booking'`)
    .bind(input.returnId, waybill)
    .run();
  return (await readPickup(db, input))?.status ?? ("ineligible" as const);
}
