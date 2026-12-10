-- Migration number: 0011 	 2026-12-10T06:33:22.856Z
CREATE TABLE order_returns (
  id TEXT PRIMARY KEY NOT NULL,
  order_id TEXT NOT NULL REFERENCES orders (id) ON DELETE RESTRICT,
  submission_key TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('changeOfMind', 'fit', 'damaged', 'wrongItem', 'notAsDescribed')),
  shopper_note TEXT CHECK (length(shopper_note) BETWEEN 1 AND 600),
  shipping_fee_paise INTEGER NOT NULL CHECK (shipping_fee_paise BETWEEN 0 AND 2147483647),
  requested_at INTEGER NOT NULL DEFAULT (unixepoch()),
  closed_at INTEGER CHECK (closed_at IS NULL OR closed_at >= requested_at),
  UNIQUE (id, order_id),
  UNIQUE (order_id, submission_key),
  CHECK (shipping_fee_paise = 0 OR reason IN ('changeOfMind', 'fit'))
) STRICT;
CREATE UNIQUE INDEX order_returns_open_order ON order_returns (order_id) WHERE closed_at IS NULL;

CREATE TABLE order_return_items (
  return_id TEXT NOT NULL,
  order_id TEXT NOT NULL,
  variant_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (return_id, variant_id),
  FOREIGN KEY (return_id, order_id) REFERENCES order_returns (id, order_id) ON DELETE RESTRICT,
  FOREIGN KEY (order_id, variant_id) REFERENCES order_items (order_id, variant_id) ON DELETE RESTRICT
) STRICT;
