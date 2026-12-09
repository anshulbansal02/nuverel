ALTER TABLE shipments ADD COLUMN packed_at INTEGER
  CHECK (packed_at IS NULL OR (state = 'booked' AND packed_at >= booked_at));
