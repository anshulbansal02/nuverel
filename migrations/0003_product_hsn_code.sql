-- Migration number: 0003 	 2026-12-09T09:31:59.325Z
ALTER TABLE products ADD COLUMN hsn_code TEXT CHECK (
  hsn_code IS NULL OR (length(hsn_code) IN (4, 6, 8) AND hsn_code NOT GLOB '*[^0-9]*')
);
