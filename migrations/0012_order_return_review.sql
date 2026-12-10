-- Migration number: 0012 	 2026-12-10T06:46:44.625Z
ALTER TABLE order_returns ADD COLUMN reviewed_at INTEGER CHECK (
  reviewed_at IS NULL OR reviewed_at >= requested_at
);
ALTER TABLE order_returns ADD COLUMN decline_message TEXT CHECK (
  decline_message IS NULL OR (
    length(trim(decline_message)) BETWEEN 1 AND 600
    AND reviewed_at IS NOT NULL AND closed_at IS NOT NULL AND closed_at = reviewed_at
  )
);
