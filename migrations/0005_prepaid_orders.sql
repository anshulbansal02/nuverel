DROP TRIGGER check_cod_delivery;
DROP TRIGGER allocate_order_stock;

ALTER TABLE order_items RENAME TO old_order_items;
ALTER TABLE orders RENAME TO old_orders;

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
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cod', 'prepaid')),
  subtotal_paise INTEGER NOT NULL CHECK (subtotal_paise >= 0),
  shipping_paise INTEGER NOT NULL CHECK (shipping_paise >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  allocation_state TEXT NOT NULL DEFAULT 'committed'
    CHECK (allocation_state IN ('held', 'committed', 'released')),
  hold_expires_at INTEGER,
  CHECK (
    (payment_method = 'cod' AND allocation_state = 'committed' AND hold_expires_at IS NULL)
    OR (payment_method = 'prepaid' AND hold_expires_at IS NOT NULL)
  )
) STRICT;

INSERT INTO orders (
  id, reference, submission_key, submission_hash, recipient_name, phone,
  address_line, city, region, pin, payment_method, subtotal_paise, shipping_paise, created_at
)
SELECT id, reference, submission_key, submission_hash, recipient_name, phone,
       address_line, city, region, pin, payment_method, subtotal_paise, shipping_paise, created_at
FROM old_orders;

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

INSERT INTO order_items SELECT * FROM old_order_items;
DROP TABLE old_order_items;
DROP TABLE old_orders;

CREATE TABLE payments (
  order_id TEXT PRIMARY KEY NOT NULL REFERENCES orders (id) ON DELETE RESTRICT,
  provider TEXT NOT NULL,
  provider_session_id TEXT,
  provider_payment_id TEXT,
  creation_started_at INTEGER,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'expired', 'review')),
  UNIQUE (provider, provider_session_id),
  UNIQUE (provider, provider_payment_id)
) STRICT;

CREATE INDEX orders_expiring_holds ON orders (hold_expires_at)
  WHERE allocation_state = 'held';

CREATE TRIGGER check_order_delivery BEFORE INSERT ON orders
WHEN NOT EXISTS (
  SELECT 1 FROM delivery_pins p JOIN delivery_zones z ON z.id = p.zone_id
  WHERE p.pin = NEW.pin AND z.fee_paise = NEW.shipping_paise
    AND (NEW.payment_method = 'prepaid' OR z.allows_cod = 1)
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

CREATE TRIGGER release_order_stock AFTER UPDATE OF allocation_state ON orders
WHEN OLD.allocation_state = 'held' AND NEW.allocation_state = 'released'
BEGIN
  UPDATE product_variants
  SET stock_available = stock_available + items.quantity, stock_version = stock_version + 1
  FROM order_items items
  WHERE items.order_id = NEW.id AND items.variant_id = product_variants.id;
END;
