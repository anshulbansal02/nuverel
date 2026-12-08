CREATE TABLE orders (
  id TEXT PRIMARY KEY NOT NULL,
  reference TEXT NOT NULL UNIQUE,
  submission_key TEXT NOT NULL UNIQUE,
  submission_hash TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address_line TEXT NOT NULL,
  city TEXT NOT NULL,
  region TEXT NOT NULL,
  pin TEXT NOT NULL CHECK (length(pin) = 6 AND pin NOT GLOB '*[^0-9]*'),
  payment_method TEXT NOT NULL CHECK (payment_method = 'cod'),
  subtotal_paise INTEGER NOT NULL CHECK (subtotal_paise >= 0),
  shipping_paise INTEGER NOT NULL CHECK (shipping_paise >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;

CREATE TABLE order_items (
  order_id TEXT NOT NULL REFERENCES orders (id) ON DELETE RESTRICT,
  variant_id TEXT NOT NULL REFERENCES product_variants (id) ON DELETE RESTRICT,
  product_name TEXT NOT NULL,
  sku TEXT NOT NULL,
  colour TEXT NOT NULL,
  size TEXT NOT NULL,
  unit_price_paise INTEGER NOT NULL CHECK (unit_price_paise >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (order_id, variant_id)
) STRICT;

CREATE TRIGGER check_cod_delivery BEFORE INSERT ON orders
WHEN NEW.payment_method = 'cod' AND NOT EXISTS (
  SELECT 1 FROM delivery_pins p JOIN delivery_zones z ON z.id = p.zone_id
  WHERE p.pin = NEW.pin AND z.allows_cod = 1 AND z.fee_paise = NEW.shipping_paise
)
BEGIN
  SELECT RAISE(ABORT, 'checkout_delivery_changed');
END;

CREATE TRIGGER allocate_order_stock AFTER INSERT ON order_items
BEGIN
  UPDATE product_variants
  SET stock_available = stock_available - NEW.quantity, stock_version = stock_version + 1
  WHERE id = NEW.variant_id AND stock_available >= NEW.quantity AND active = 1
    AND EXISTS (
      SELECT 1 FROM product_colors c JOIN products p ON p.id = c.product_id
      WHERE c.id = product_variants.color_id AND c.active = 1 AND p.status = 'published'
        AND COALESCE(c.price_override_paise, p.base_price_paise) = NEW.unit_price_paise
        AND EXISTS (
          SELECT 1 FROM product_media m JOIN product_media_variants mv ON mv.media_id = m.id
          WHERE m.product_id = p.id
        )
    );
  SELECT CASE WHEN changes() <> 1 THEN RAISE(ABORT, 'checkout_item_changed') END;
END;
