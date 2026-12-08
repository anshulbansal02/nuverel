CREATE TABLE product_media (
  id TEXT PRIMARY KEY NOT NULL,
  product_id TEXT NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
  upload_id TEXT NOT NULL UNIQUE,
  alt_text TEXT NOT NULL CHECK (length(trim(alt_text)) BETWEEN 1 AND 240),
  sort_order INTEGER NOT NULL CHECK (sort_order >= 0)
) STRICT;

CREATE INDEX product_media_product_order_idx ON product_media (product_id, sort_order);

CREATE TABLE product_media_variants (
  media_id TEXT NOT NULL REFERENCES product_media (id) ON DELETE RESTRICT,
  width INTEGER NOT NULL CHECK (width BETWEEN 1 AND 1280),
  height INTEGER NOT NULL CHECK (height BETWEEN 1 AND 4096),
  object_key TEXT NOT NULL UNIQUE,
  PRIMARY KEY (media_id, width)
) STRICT;
