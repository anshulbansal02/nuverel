-- Migration number: 0005 	 2026-12-09T09:49:05.293Z
CREATE TABLE delivery_states (
  code TEXT PRIMARY KEY NOT NULL CHECK (length(code) = 2 AND code NOT GLOB '*[^0-9]*'),
  name TEXT COLLATE NOCASE NOT NULL UNIQUE CHECK (length(trim(name)) BETWEEN 1 AND 100)
) STRICT;

ALTER TABLE delivery_pins ADD COLUMN state_code TEXT REFERENCES delivery_states (code) ON DELETE RESTRICT;
ALTER TABLE orders ADD COLUMN delivery_state_code TEXT CHECK (
  delivery_state_code IS NULL OR (
    length(delivery_state_code) = 2 AND delivery_state_code NOT GLOB '*[^0-9]*'
  )
);

DROP TRIGGER check_order_delivery;
CREATE TRIGGER check_order_delivery BEFORE INSERT ON orders
WHEN NOT EXISTS (
  SELECT 1 FROM delivery_pins p
  JOIN delivery_zones z ON z.id = p.zone_id
  JOIN delivery_states state ON state.code = p.state_code
  JOIN shipping_policies s ON s.id = 1
  WHERE p.pin = NEW.pin AND (NEW.payment_method = 'prepaid' OR z.allows_cod = 1)
    AND state.code = NEW.delivery_state_code AND NEW.region = state.name
    AND NEW.shipping_paise = CASE
      WHEN NEW.subtotal_paise - NEW.discount_paise >= s.free_shipping_minimum_paise THEN 0
      ELSE s.flat_fee_paise
    END
)
BEGIN
  SELECT RAISE(ABORT, 'checkout_delivery_changed');
END;
