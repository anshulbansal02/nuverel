-- Migration number: 0008 	 2026-12-09T11:34:52.082Z
ALTER TABLE shipments ADD COLUMN pickup_location TEXT CHECK (pickup_location IS NULL OR length(trim(pickup_location)) > 0);
ALTER TABLE shipments ADD COLUMN collected_at INTEGER CHECK (
  collected_at IS NULL OR (packed_at IS NOT NULL AND collected_at >= packed_at)
);
CREATE INDEX shipments_ready_for_warehouse_pickup ON shipments (carrier, pickup_location)
  WHERE state = 'booked' AND packed_at IS NOT NULL AND collected_at IS NULL;

CREATE TABLE pickup_requests (
  id TEXT PRIMARY KEY NOT NULL,
  carrier TEXT NOT NULL,
  pickup_location TEXT NOT NULL,
  requested_for INTEGER NOT NULL,
  expected_parcel_count INTEGER NOT NULL CHECK (expected_parcel_count > 0),
  carrier_reference TEXT,
  status TEXT NOT NULL CHECK (status IN ('submitting', 'scheduled', 'review', 'rejected', 'closed')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  closed_at INTEGER,
  CHECK (status <> 'scheduled' OR carrier_reference IS NOT NULL),
  CHECK ((status = 'closed') = (closed_at IS NOT NULL))
) STRICT;
CREATE UNIQUE INDEX pickup_requests_active_warehouse ON pickup_requests (carrier, pickup_location)
  WHERE status IN ('submitting', 'scheduled', 'review');
