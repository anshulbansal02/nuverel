-- Migration number: 0015 	 2026-12-10T08:24:09.944Z
CREATE UNIQUE INDEX payments_refund_identity ON payments (order_id, provider, provider_payment_id);

CREATE TABLE refunds_replacement (
  id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
  order_id TEXT NOT NULL REFERENCES orders (id) ON DELETE RESTRICT,
  return_id TEXT,
  provider TEXT,
  provider_payment_id TEXT,
  provider_refund_id TEXT,
  manual_reference TEXT COLLATE NOCASE UNIQUE CHECK (length(trim(manual_reference)) BETWEEN 1 AND 100),
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  reason TEXT NOT NULL DEFAULT 'payment_review' CHECK (reason IN ('payment_review', 'cancellation', 'return')),
  attempted_at INTEGER,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  confirmed_at INTEGER,
  failed_at INTEGER,
  FOREIGN KEY (order_id, provider, provider_payment_id)
    REFERENCES payments (order_id, provider, provider_payment_id) ON DELETE RESTRICT,
  FOREIGN KEY (return_id, order_id) REFERENCES order_returns (id, order_id) ON DELETE RESTRICT,
  UNIQUE (provider, provider_refund_id),
  UNIQUE (return_id),
  CHECK ((reason = 'return') = (return_id IS NOT NULL)),
  CHECK (reason != 'payment_review' OR confirmed_at IS NOT NULL),
  CHECK (confirmed_at IS NULL OR failed_at IS NULL),
  CHECK (failed_at IS NULL OR (reason = 'return' AND provider_refund_id IS NOT NULL)),
  CHECK (
    (provider IS NOT NULL AND provider_payment_id IS NOT NULL AND manual_reference IS NULL
      AND (confirmed_at IS NULL OR provider_refund_id IS NOT NULL))
    OR
    (provider IS NULL AND provider_payment_id IS NULL AND provider_refund_id IS NULL
      AND reason = 'return' AND manual_reference IS NOT NULL AND confirmed_at IS NOT NULL)
  )
) STRICT;

INSERT INTO refunds_replacement (
  id, order_id, provider, provider_payment_id, provider_refund_id, amount_paise, reason,
  attempted_at, attempts, confirmed_at
)
SELECT id, order_id, provider, provider_payment_id, provider_refund_id, amount_paise, reason,
  attempted_at, attempts, confirmed_at FROM refunds;

DROP TABLE refunds;
ALTER TABLE refunds_replacement RENAME TO refunds;
CREATE INDEX refunds_order ON refunds (order_id);
CREATE UNIQUE INDEX refunds_cancellation_order ON refunds (order_id) WHERE reason = 'cancellation';
CREATE INDEX refunds_cancellation_pending ON refunds (provider, attempted_at)
  WHERE reason = 'cancellation' AND confirmed_at IS NULL;
CREATE INDEX refunds_return_pending ON refunds (provider, attempted_at)
  WHERE reason = 'return' AND confirmed_at IS NULL AND failed_at IS NULL;
