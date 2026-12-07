CREATE TABLE products (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(trim(id)) > 0),
  slug TEXT NOT NULL UNIQUE CHECK (
    length(slug) > 0
    AND slug NOT GLOB '*[^a-z0-9-]*'
    AND slug NOT LIKE '-%'
    AND slug NOT LIKE '%-'
  ),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  description TEXT NOT NULL DEFAULT '',
  category_id TEXT NOT NULL CHECK (length(trim(category_id)) > 0),
  base_price_paise INTEGER NOT NULL CHECK (base_price_paise >= 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived'))
) STRICT;

CREATE INDEX products_category_status_idx ON products (category_id, status);

CREATE TABLE product_colors (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(trim(id)) > 0),
  product_id TEXT NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
  code TEXT COLLATE NOCASE NOT NULL CHECK (length(trim(code)) > 0 AND code = trim(code)),
  label TEXT NOT NULL CHECK (length(trim(label)) > 0),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  price_override_paise INTEGER CHECK (price_override_paise >= 0),
  UNIQUE (product_id, code)
) STRICT;

CREATE TABLE product_variants (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(trim(id)) > 0),
  color_id TEXT NOT NULL REFERENCES product_colors (id) ON DELETE RESTRICT,
  sku TEXT COLLATE NOCASE NOT NULL UNIQUE CHECK (length(trim(sku)) > 0 AND sku = trim(sku)),
  size_code TEXT COLLATE NOCASE NOT NULL CHECK (
    length(trim(size_code)) > 0 AND size_code = trim(size_code)
  ),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  stock_available INTEGER NOT NULL DEFAULT 0 CHECK (stock_available >= 0),
  stock_version INTEGER NOT NULL DEFAULT 0 CHECK (stock_version >= 0),
  UNIQUE (color_id, size_code)
) STRICT;
