CREATE TABLE shipments (
  order_id TEXT PRIMARY KEY NOT NULL REFERENCES orders (id) ON DELETE RESTRICT,
  carrier TEXT NOT NULL,
  waybill TEXT,
  state TEXT NOT NULL CHECK (state IN ('booking', 'booked', 'review')),
  review_reason TEXT CHECK (review_reason IN ('missing_details', 'waybill_unavailable', 'booking_unconfirmed', 'order_changed')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  attempted_at INTEGER NOT NULL DEFAULT (unixepoch()),
  booked_at INTEGER,
  UNIQUE (carrier, waybill),
  CHECK ((state = 'booked') = (booked_at IS NOT NULL)),
  CHECK (state <> 'booked' OR waybill IS NOT NULL),
  CHECK ((state = 'review') = (review_reason IS NOT NULL))
) STRICT;

CREATE INDEX shipments_booking_attempt ON shipments (attempted_at) WHERE state = 'booking';
