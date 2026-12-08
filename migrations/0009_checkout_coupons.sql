CREATE TABLE coupons (
  code TEXT PRIMARY KEY NOT NULL CHECK (
    length(code) BETWEEN 1 AND 32 AND code NOT GLOB '*[^A-Z0-9-]*'
  ),
  kind TEXT NOT NULL CHECK (kind IN ('percentage', 'fixed')),
  value INTEGER NOT NULL CHECK (value > 0 AND (kind = 'fixed' OR value <= 10000)),
  max_discount_paise INTEGER CHECK (max_discount_paise > 0),
  min_subtotal_paise INTEGER NOT NULL DEFAULT 0 CHECK (min_subtotal_paise >= 0),
  starts_at INTEGER NOT NULL,
  ends_at INTEGER CHECK (ends_at > starts_at),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  includes_sale INTEGER NOT NULL DEFAULT 0 CHECK (includes_sale IN (0, 1)),
  redemption_limit INTEGER CHECK (redemption_limit > 0),
  phone_limit INTEGER CHECK (phone_limit > 0),
  CHECK ((kind = 'percentage') = (max_discount_paise IS NOT NULL))
) STRICT;

ALTER TABLE product_colors ADD COLUMN on_sale INTEGER NOT NULL DEFAULT 0 CHECK (on_sale IN (0, 1));
ALTER TABLE orders ADD COLUMN coupon_code TEXT REFERENCES coupons (code) ON DELETE RESTRICT;
ALTER TABLE orders ADD COLUMN discount_paise INTEGER NOT NULL DEFAULT 0
  CONSTRAINT valid_order_discount CHECK (
    discount_paise BETWEEN 0 AND subtotal_paise AND (coupon_code IS NOT NULL) = (discount_paise > 0)
  );
ALTER TABLE orders ADD COLUMN total_paise INTEGER
  GENERATED ALWAYS AS (subtotal_paise + shipping_paise - discount_paise) VIRTUAL;
ALTER TABLE order_items ADD COLUMN discount_paise INTEGER NOT NULL DEFAULT 0
  CHECK (discount_paise BETWEEN 0 AND unit_price_paise * quantity);

CREATE INDEX orders_coupon_redemptions_idx ON orders (coupon_code, substr(phone, -10))
  WHERE coupon_code IS NOT NULL AND allocation_state IN ('held', 'committed');
