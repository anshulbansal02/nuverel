CREATE TABLE payment_events (
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  order_id TEXT NOT NULL REFERENCES payments (order_id) ON DELETE RESTRICT,
  provider_payment_id TEXT NOT NULL,
  received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (provider, event_id)
) STRICT;

CREATE INDEX payment_events_order ON payment_events (order_id);
