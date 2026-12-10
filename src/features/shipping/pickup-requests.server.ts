import { shipmentEligibleOrder } from "./shipment-booking.server";
import type { PickupCarrier, PickupParcel } from "./shipment-carrier.server";

const reviewAfterSeconds = 30;
const activePickup = "status IN ('submitting', 'scheduled', 'review')";
const reviewablePickup = `(status IN ('scheduled', 'review') OR
  (status = 'submitting' AND created_at <= unixepoch() - ${reviewAfterSeconds}))`;
const readyParcels = `FROM shipments s JOIN orders o ON o.id = s.order_id
  WHERE s.carrier = ? AND s.pickup_location = ? AND s.state = 'booked'
  AND s.packed_at IS NOT NULL AND s.collected_at IS NULL AND ${shipmentEligibleOrder}`;

type ActivePickup = {
  id: string;
  requestedFor: number;
  expectedCount: number;
  carrierReference: string | null;
  status: "submitting" | "scheduled" | "review";
};

export async function readPickupOverview(db: D1Database, carrier: PickupCarrier) {
  const { id, pickupLocation } = carrier;
  const pickup = await db
    .prepare(`SELECT totals.count, id, requested_for AS requestedFor, expected_parcel_count AS expectedCount,
      carrier_reference AS carrierReference,
      CASE WHEN status = 'submitting' AND ${reviewablePickup} THEN 'review' ELSE status END AS status
      FROM (SELECT count(*) AS count ${readyParcels}) totals
      LEFT JOIN pickup_requests ON carrier = ? AND pickup_location = ? AND ${activePickup}`)
    .bind(id, pickupLocation, id, pickupLocation)
    .first<({ id: null } | ActivePickup) & { count: number }>();
  return {
    location: pickupLocation,
    count: pickup?.count ?? 0,
    active: pickup?.id ? pickup : undefined,
  };
}

export async function scheduleWarehousePickup(
  db: D1Database,
  carrier: PickupCarrier,
  input: { date: string; time: string; expectedCount: number },
) {
  const requestedFor = Date.parse(`${input.date}T${input.time}:00+05:30`) / 1000;
  if (!Number.isInteger(requestedFor) || requestedFor <= Date.now() / 1000) return "invalidTime";

  const id = crypto.randomUUID();
  const location = carrier.pickupLocation;
  const claim = await db
    .prepare(`INSERT INTO pickup_requests
    (id, carrier, pickup_location, requested_for, expected_parcel_count, status)
    SELECT ?, ?, ?, ?, ?, 'submitting'
    WHERE (SELECT count(*) ${readyParcels}) = ?
    ON CONFLICT DO NOTHING RETURNING id`)
    .bind(
      id,
      carrier.id,
      location,
      requestedFor,
      input.expectedCount,
      carrier.id,
      location,
      input.expectedCount,
    )
    .first();
  if (!claim) {
    const overview = await readPickupOverview(db, carrier);
    return overview.active ? "alreadyRequested" : "countChanged";
  }

  const result = await carrier.schedule(input).catch(() => ({ status: "review" as const }));
  await db
    .prepare(`UPDATE pickup_requests SET status = ?, carrier_reference = ?
    WHERE id = ? AND status = 'submitting'`)
    .bind(result.status, result.status === "scheduled" ? result.carrierReference : null, id)
    .run();
  return result.status;
}

export async function closeWarehousePickup(db: D1Database, carrier: PickupCarrier, id: string) {
  const pickup = await db
    .prepare(`SELECT id FROM pickup_requests
    WHERE id = ? AND carrier = ? AND pickup_location = ? AND ${reviewablePickup}`)
    .bind(id, carrier.id, carrier.pickupLocation)
    .first();
  if (!pickup) return "pickupChanged";

  const { results: parcels } = await db
    .prepare(`SELECT o.reference, s.waybill ${readyParcels}`)
    .bind(carrier.id, carrier.pickupLocation)
    .all<PickupParcel>();
  const collected = await carrier.collectedWaybills(parcels).catch(() => null);
  if (!collected) return "trackingUnavailable";

  const [, closed] = await db.batch([
    db
      .prepare(`UPDATE shipments SET collected_at = unixepoch()
      WHERE carrier = ? AND pickup_location = ? AND collected_at IS NULL
      AND state = 'booked' AND packed_at IS NOT NULL
      AND waybill IN (SELECT value FROM json_each(?))
      AND EXISTS (SELECT 1 FROM pickup_requests WHERE id = ? AND ${reviewablePickup})`)
      .bind(carrier.id, carrier.pickupLocation, JSON.stringify(collected), id),
    db
      .prepare(`UPDATE pickup_requests SET status = 'closed', closed_at = unixepoch()
      WHERE id = ? AND ${reviewablePickup} RETURNING id`)
      .bind(id),
  ]);
  return closed?.results.length ? "closed" : "pickupChanged";
}
