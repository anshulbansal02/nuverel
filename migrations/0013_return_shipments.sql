-- Migration number: 0013 	 2026-12-10T07:18:28.430Z
CREATE TABLE return_shipments (
  return_id TEXT PRIMARY KEY NOT NULL REFERENCES order_returns (id) ON DELETE RESTRICT,
  carrier TEXT NOT NULL CHECK (length(trim(carrier)) > 0),
  return_location TEXT NOT NULL CHECK (length(trim(return_location)) > 0),
  state TEXT NOT NULL CHECK (state IN ('booking', 'review', 'booked')),
  attempted_at INTEGER NOT NULL DEFAULT (unixepoch()),
  waybill TEXT CHECK (length(trim(waybill)) > 0),
  booked_at INTEGER,
  UNIQUE (carrier, waybill),
  CHECK (state = 'booking' OR waybill IS NOT NULL),
  CHECK ((state = 'booked') = (booked_at IS NOT NULL)),
  CHECK (booked_at IS NULL OR booked_at >= attempted_at)
) STRICT;
