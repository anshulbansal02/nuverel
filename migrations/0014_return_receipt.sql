-- Migration number: 0014 	 2026-12-10T07:46:26.690Z
ALTER TABLE order_returns ADD COLUMN received_at INTEGER CHECK (
  received_at IS NULL OR (
    reviewed_at IS NOT NULL AND decline_message IS NULL AND received_at >= reviewed_at
  )
);

ALTER TABLE order_return_items ADD COLUMN received_quantity INTEGER CHECK (
  received_quantity IS NULL OR received_quantity BETWEEN 0 AND quantity
);
ALTER TABLE order_return_items ADD COLUMN restocked_quantity INTEGER CHECK (
  (received_quantity IS NULL) = (restocked_quantity IS NULL)
  AND (restocked_quantity IS NULL OR restocked_quantity BETWEEN 0 AND received_quantity)
);

CREATE TRIGGER restock_received_return_item AFTER UPDATE OF received_quantity ON order_return_items
WHEN OLD.received_quantity IS NULL AND NEW.restocked_quantity > 0
BEGIN
  UPDATE product_variants
  SET stock_available = stock_available + NEW.restocked_quantity, stock_version = stock_version + 1
  WHERE id = NEW.variant_id;
END;

CREATE TRIGGER keep_return_receipt_quantities BEFORE UPDATE OF received_quantity, restocked_quantity
ON order_return_items
WHEN OLD.received_quantity IS NOT NULL
  AND (NEW.received_quantity IS NOT OLD.received_quantity
    OR NEW.restocked_quantity IS NOT OLD.restocked_quantity)
BEGIN
  SELECT RAISE(ABORT, 'return_receipt_already_recorded');
END;
