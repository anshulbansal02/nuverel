CREATE TABLE coupons_next (
  code TEXT PRIMARY KEY NOT NULL CHECK (
    length(code) BETWEEN 1 AND 32 AND code NOT GLOB '*[^A-Z0-9-]*'
  ),
  kind TEXT NOT NULL CHECK (kind IN ('percentage', 'fixed', 'buy_get')),
  value INTEGER,
  max_discount_paise INTEGER CHECK (max_discount_paise > 0),
  min_subtotal_paise INTEGER NOT NULL DEFAULT 0 CHECK (min_subtotal_paise >= 0),
  starts_at INTEGER NOT NULL,
  ends_at INTEGER CHECK (ends_at > starts_at),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  includes_sale INTEGER NOT NULL DEFAULT 0 CHECK (includes_sale IN (0, 1)),
  redemption_limit INTEGER CHECK (redemption_limit > 0),
  phone_limit INTEGER CHECK (phone_limit > 0),
  buy_quantity INTEGER,
  get_quantity INTEGER,
  CHECK (
    (kind = 'percentage' AND value IS NOT NULL AND value BETWEEN 1 AND 10000 AND max_discount_paise IS NOT NULL)
    OR (kind = 'fixed' AND value IS NOT NULL AND value > 0 AND max_discount_paise IS NULL)
    OR (kind = 'buy_get' AND value IS NULL AND max_discount_paise IS NULL)
  ),
  CHECK (
    (kind = 'buy_get' AND buy_quantity IS NOT NULL AND buy_quantity > 0
      AND get_quantity IS NOT NULL AND get_quantity > 0)
    OR (kind <> 'buy_get' AND buy_quantity IS NULL AND get_quantity IS NULL)
  )
) STRICT;

INSERT INTO coupons_next (
  code, kind, value, max_discount_paise, min_subtotal_paise, starts_at, ends_at,
  active, includes_sale, redemption_limit, phone_limit
)
SELECT code, kind, value, max_discount_paise, min_subtotal_paise, starts_at, ends_at,
  active, includes_sale, redemption_limit, phone_limit FROM coupons;

-- Free the parent table's restricted references during this atomic migration.
CREATE TABLE coupon_order_backup (
  id TEXT PRIMARY KEY NOT NULL,
  coupon_code TEXT NOT NULL,
  discount_paise INTEGER NOT NULL
) STRICT;
INSERT INTO coupon_order_backup
SELECT id, coupon_code, discount_paise FROM orders WHERE coupon_code IS NOT NULL;
UPDATE orders SET coupon_code = NULL, discount_paise = 0 WHERE coupon_code IS NOT NULL;
DROP TABLE coupons;
ALTER TABLE coupons_next RENAME TO coupons;
UPDATE orders SET (coupon_code, discount_paise) = (
  SELECT b.coupon_code, b.discount_paise FROM coupon_order_backup b WHERE b.id = orders.id
) WHERE id IN (SELECT id FROM coupon_order_backup);
DROP TABLE coupon_order_backup;

CREATE TABLE coupon_variants (
  coupon_code TEXT NOT NULL REFERENCES coupons (code) ON DELETE RESTRICT,
  role TEXT NOT NULL CHECK (role IN ('buy', 'get')),
  variant_id TEXT NOT NULL REFERENCES product_variants (id) ON DELETE RESTRICT,
  PRIMARY KEY (coupon_code, role, variant_id)
) STRICT;
