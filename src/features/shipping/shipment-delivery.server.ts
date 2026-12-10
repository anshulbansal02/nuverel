import type { DeliveryTracking, PickupParcel } from "./shipment-carrier.server";

const batchSize = 50;
const checkIntervalSeconds = 60 * 60;
const trackingWindowSeconds = 30 * 24 * 60 * 60;

export async function refreshShipmentDelivery(db: D1Database, tracking: DeliveryTracking) {
  const { results: parcels } = await db
    .prepare(`UPDATE shipments SET delivery_checked_at = unixepoch()
    WHERE order_id IN (
      SELECT s.order_id FROM shipments s JOIN orders o ON o.id = s.order_id
      WHERE s.carrier = ? AND s.state = 'booked' AND s.delivered_at IS NULL
        AND s.collected_at >= unixepoch() - ? AND o.closed_at IS NULL
        AND (s.delivery_checked_at IS NULL OR s.delivery_checked_at <= unixepoch() - ?)
      ORDER BY s.delivery_checked_at, s.collected_at, s.order_id LIMIT ?
    )
    RETURNING waybill, (SELECT reference FROM orders WHERE id = shipments.order_id) AS reference`)
    .bind(tracking.id, trackingWindowSeconds, checkIntervalSeconds, batchSize)
    .all<PickupParcel>();
  if (!parcels.length) return;

  const deliveries = await tracking.deliveredParcels(parcels).catch(() => {
    console.warn("Could not confirm carrier delivery status");
    return [];
  });
  if (!deliveries.length) return;
  await db
    .prepare(`WITH scans AS (
      SELECT json_extract(value, '$.waybill') AS waybill,
        json_extract(value, '$.deliveredAt') AS delivered_at FROM json_each(?)
    )
    UPDATE shipments AS s SET delivered_at = scans.delivered_at
    FROM scans WHERE s.carrier = ? AND s.waybill = scans.waybill
      AND s.state = 'booked' AND s.delivered_at IS NULL AND s.collected_at IS NOT NULL
      AND scans.delivered_at BETWEEN s.packed_at AND unixepoch()
      AND EXISTS (SELECT 1 FROM orders WHERE id = s.order_id AND closed_at IS NULL)`)
    .bind(JSON.stringify(deliveries), tracking.id)
    .run();
}
