ALTER TABLE orders ADD COLUMN email TEXT;
ALTER TABLE orders ADD COLUMN closed_at INTEGER;

DROP INDEX shopper_passkeys_credentialID_idx;
CREATE UNIQUE INDEX shopper_passkeys_credential_id ON shopper_passkeys (credentialID);

CREATE TABLE shopper_order_access (
  order_id TEXT PRIMARY KEY NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  user_id TEXT REFERENCES shopper_users (id) ON DELETE RESTRICT,
  checkout_digest TEXT,
  expires_at INTEGER,
  CHECK (
    (user_id IS NULL AND checkout_digest IS NOT NULL AND expires_at IS NOT NULL)
    OR (user_id IS NOT NULL AND checkout_digest IS NULL AND expires_at IS NULL)
  )
) STRICT;

CREATE INDEX shopper_order_access_user ON shopper_order_access (user_id)
  WHERE user_id IS NOT NULL;

CREATE TABLE shopper_code_requests (
  destination_key TEXT PRIMARY KEY NOT NULL,
  challenge_id TEXT NOT NULL UNIQUE,
  order_id TEXT REFERENCES orders (id) ON DELETE CASCADE,
  browser_digest TEXT NOT NULL,
  sent_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  in_use INTEGER NOT NULL DEFAULT 0 CHECK (in_use IN (0, 1))
) STRICT;

CREATE INDEX shopper_code_requests_expiry ON shopper_code_requests (expires_at);

CREATE TABLE shopper_sms_usage (
  day INTEGER PRIMARY KEY NOT NULL,
  sends INTEGER NOT NULL CHECK (sends > 0)
) STRICT;

-- Private QA delivery sink. The public application has no read endpoint.
CREATE TABLE shopper_qa_codes (
  destination TEXT PRIMARY KEY NOT NULL,
  code TEXT NOT NULL,
  expires_at INTEGER NOT NULL
) STRICT;
