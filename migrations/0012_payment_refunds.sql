CREATE TABLE refunds (
  provider TEXT NOT NULL,
  provider_refund_id TEXT NOT NULL,
  order_id TEXT NOT NULL REFERENCES payments (order_id) ON DELETE RESTRICT,
  provider_payment_id TEXT NOT NULL,
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  confirmed_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (provider, provider_refund_id)
) STRICT;

CREATE INDEX refunds_order ON refunds (order_id);
