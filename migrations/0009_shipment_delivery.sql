-- Migration number: 0009 	 2026-12-10T05:23:41.492Z
ALTER TABLE shipments ADD COLUMN delivery_checked_at INTEGER;
ALTER TABLE shipments ADD COLUMN delivered_at INTEGER CHECK (
  delivered_at IS NULL OR (collected_at IS NOT NULL AND delivered_at >= packed_at)
);
CREATE INDEX shipments_pending_delivery ON shipments (carrier, delivery_checked_at, collected_at)
  WHERE delivered_at IS NULL AND collected_at IS NOT NULL AND state = 'booked';
