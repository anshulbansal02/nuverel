CREATE TABLE shipping_policies (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  flat_fee_paise INTEGER NOT NULL CHECK (flat_fee_paise >= 0),
  free_shipping_minimum_paise INTEGER NOT NULL CHECK (free_shipping_minimum_paise >= 0)
) STRICT;

DROP TRIGGER check_order_delivery;
ALTER TABLE delivery_zones DROP COLUMN fee_paise;

CREATE TRIGGER check_order_delivery BEFORE INSERT ON orders
WHEN NOT EXISTS (
  SELECT 1 FROM delivery_pins p
  JOIN delivery_zones z ON z.id = p.zone_id
  JOIN shipping_policies s ON s.id = 1
  WHERE p.pin = NEW.pin AND (NEW.payment_method = 'prepaid' OR z.allows_cod = 1)
    AND NEW.shipping_paise = CASE
      WHEN NEW.subtotal_paise - NEW.discount_paise >= s.free_shipping_minimum_paise THEN 0
      ELSE s.flat_fee_paise
    END
)
BEGIN
  SELECT RAISE(ABORT, 'checkout_delivery_changed');
END;
