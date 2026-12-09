-- Migration number: 0004 	 2026-12-09T09:41:57.344Z
ALTER TABLE order_items ADD COLUMN hsn_code TEXT CHECK (
  hsn_code IS NULL OR (length(hsn_code) IN (4, 6, 8) AND hsn_code NOT GLOB '*[^0-9]*')
);
