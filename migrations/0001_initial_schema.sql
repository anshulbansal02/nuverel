CREATE TABLE products (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(trim(id)) > 0),
  slug TEXT NOT NULL UNIQUE CHECK (
    length(slug) > 0
    AND slug NOT GLOB '*[^a-z0-9-]*'
    AND slug NOT LIKE '-%'
    AND slug NOT LIKE '%-'
  ),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  description TEXT NOT NULL DEFAULT '',
  category_id TEXT NOT NULL CHECK (length(trim(category_id)) > 0),
  base_price_paise INTEGER NOT NULL CHECK (base_price_paise >= 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived'))
) STRICT;
CREATE INDEX products_category_status_idx ON products (category_id, status);
CREATE TABLE product_colors (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(trim(id)) > 0),
  product_id TEXT NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
  code TEXT COLLATE NOCASE NOT NULL CHECK (length(trim(code)) > 0 AND code = trim(code)),
  label TEXT NOT NULL CHECK (length(trim(label)) > 0),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  price_override_paise INTEGER CHECK (price_override_paise >= 0),
  on_sale INTEGER NOT NULL DEFAULT 0 CHECK (on_sale IN (0, 1)),
  UNIQUE (product_id, code)
) STRICT;
CREATE TABLE product_variants (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(trim(id)) > 0),
  color_id TEXT NOT NULL REFERENCES product_colors (id) ON DELETE RESTRICT,
  sku TEXT COLLATE NOCASE NOT NULL UNIQUE CHECK (length(trim(sku)) > 0 AND sku = trim(sku)),
  size_code TEXT COLLATE NOCASE NOT NULL CHECK (
    length(trim(size_code)) > 0 AND size_code = trim(size_code)
  ),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  stock_available INTEGER NOT NULL DEFAULT 0 CHECK (stock_available >= 0),
  stock_version INTEGER NOT NULL DEFAULT 0 CHECK (stock_version >= 0),
  UNIQUE (color_id, size_code)
) STRICT;
CREATE TABLE product_media (
  id TEXT PRIMARY KEY NOT NULL,
  product_id TEXT NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
  upload_id TEXT NOT NULL UNIQUE,
  alt_text TEXT NOT NULL CHECK (length(trim(alt_text)) BETWEEN 1 AND 240),
  sort_order INTEGER NOT NULL CHECK (sort_order >= 0)
) STRICT;
CREATE INDEX product_media_product_order_idx ON product_media (product_id, sort_order);
CREATE TABLE product_media_renditions (
  media_id TEXT NOT NULL REFERENCES product_media (id) ON DELETE RESTRICT,
  width INTEGER NOT NULL CHECK (width BETWEEN 1 AND 1280),
  height INTEGER NOT NULL CHECK (height BETWEEN 1 AND 4096),
  object_key TEXT NOT NULL UNIQUE,
  PRIMARY KEY (media_id, width)
) STRICT;
CREATE TABLE delivery_zones (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(trim(id)) > 0),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  allows_cod INTEGER NOT NULL CHECK (allows_cod IN (0, 1))
) STRICT;
CREATE TABLE delivery_pins (
  pin TEXT PRIMARY KEY NOT NULL CHECK (length(pin) = 6 AND pin NOT GLOB '*[^0-9]*'),
  zone_id TEXT NOT NULL REFERENCES delivery_zones (id) ON DELETE RESTRICT
) STRICT;
CREATE INDEX delivery_pins_zone_idx ON delivery_pins (zone_id);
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
  coupon_code TEXT REFERENCES coupons (code) ON DELETE RESTRICT,
  discount_paise INTEGER NOT NULL DEFAULT 0 CONSTRAINT valid_order_discount CHECK (
    discount_paise BETWEEN 0 AND subtotal_paise AND (coupon_code IS NOT NULL) = (discount_paise > 0)
  ),
  total_paise INTEGER GENERATED ALWAYS AS (subtotal_paise + shipping_paise - discount_paise) VIRTUAL,
  email TEXT,
  closed_at INTEGER,
  CHECK (
    (payment_method = 'cod' AND allocation_state IN ('committed', 'released') AND hold_expires_at IS NULL)
    OR (payment_method = 'prepaid' AND hold_expires_at IS NOT NULL)
  )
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
  discount_paise INTEGER NOT NULL DEFAULT 0 CHECK (discount_paise BETWEEN 0 AND unit_price_paise * quantity),
  PRIMARY KEY (order_id, variant_id)
) STRICT;
CREATE TABLE order_cancellations (
  order_id TEXT PRIMARY KEY NOT NULL REFERENCES orders (id) ON DELETE RESTRICT,
  requested_at INTEGER NOT NULL DEFAULT (unixepoch()),
  state TEXT NOT NULL CHECK (state IN ('review', 'cancelled')),
  carrier_attempted_at INTEGER,
  carrier_attempts INTEGER NOT NULL DEFAULT 0 CHECK (carrier_attempts >= 0),
  resolved_at INTEGER,
  CHECK ((state = 'cancelled') = (resolved_at IS NOT NULL))
) STRICT;
CREATE INDEX order_cancellations_review ON order_cancellations (carrier_attempted_at)
  WHERE state = 'review';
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
          SELECT 1 FROM product_media m JOIN product_media_renditions r ON r.media_id = m.id
          WHERE m.product_id = p.id
        )
    );
  SELECT CASE WHEN changes() <> 1 THEN RAISE(ABORT, 'checkout_item_changed') END;
END;
CREATE TRIGGER release_order_stock AFTER UPDATE OF allocation_state ON orders
WHEN NEW.allocation_state = 'released' AND (
  OLD.allocation_state = 'held'
  OR (OLD.allocation_state = 'committed' AND EXISTS (
    SELECT 1 FROM order_cancellations WHERE order_id = NEW.id AND state = 'cancelled'
  ))
)
BEGIN
  UPDATE product_variants
  SET stock_available = stock_available + items.quantity, stock_version = stock_version + 1
  FROM order_items items
  WHERE items.order_id = NEW.id AND items.variant_id = product_variants.id;
END;
CREATE TABLE payment_events (
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  order_id TEXT NOT NULL REFERENCES payments (order_id) ON DELETE RESTRICT,
  provider_payment_id TEXT NOT NULL,
  received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  captured_amount_paise INTEGER CHECK (captured_amount_paise > 0),
  PRIMARY KEY (provider, event_id)
) STRICT;
CREATE INDEX payment_events_order ON payment_events (order_id);
CREATE INDEX orders_created_reference ON orders (created_at DESC, reference DESC);
CREATE INDEX orders_coupon_redemptions_idx ON orders (coupon_code, substr(phone, -10))
  WHERE coupon_code IS NOT NULL AND allocation_state IN ('held', 'committed');
CREATE TABLE coupons (
  code TEXT PRIMARY KEY NOT NULL CHECK (
    length(code) BETWEEN 1 AND 32 AND code NOT GLOB '*[^A-Z0-9-]*'
  ),
  kind TEXT NOT NULL CHECK (kind IN ('percentage', 'fixed', 'buy_get')),
  value INTEGER,
  max_discount_paise INTEGER CHECK (max_discount_paise > 0),
  min_subtotal_paise INTEGER NOT NULL DEFAULT 0 CHECK (min_subtotal_paise >= 0),
  starts_at INTEGER NOT NULL,
  ends_at INTEGER CHECK (ends_at > starts_at),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  includes_sale INTEGER NOT NULL DEFAULT 0 CHECK (includes_sale IN (0, 1)),
  redemption_limit INTEGER CHECK (redemption_limit > 0),
  phone_limit INTEGER CHECK (phone_limit > 0),
  buy_quantity INTEGER,
  get_quantity INTEGER,
  CHECK (
    (kind = 'percentage' AND value IS NOT NULL AND value BETWEEN 1 AND 10000 AND max_discount_paise IS NOT NULL)
    OR (kind = 'fixed' AND value IS NOT NULL AND value > 0 AND max_discount_paise IS NULL)
    OR (kind = 'buy_get' AND value IS NULL AND max_discount_paise IS NULL)
  ),
  CHECK (
    (kind = 'buy_get' AND buy_quantity IS NOT NULL AND buy_quantity > 0
      AND get_quantity IS NOT NULL AND get_quantity > 0)
    OR (kind <> 'buy_get' AND buy_quantity IS NULL AND get_quantity IS NULL)
  )
) STRICT;
CREATE TABLE coupon_variants (
  coupon_code TEXT NOT NULL REFERENCES coupons (code) ON DELETE RESTRICT,
  role TEXT NOT NULL CHECK (role IN ('buy', 'get')),
  variant_id TEXT NOT NULL REFERENCES product_variants (id) ON DELETE RESTRICT,
  PRIMARY KEY (coupon_code, role, variant_id)
) STRICT;
CREATE TABLE shipping_policies (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  flat_fee_paise INTEGER NOT NULL CHECK (flat_fee_paise >= 0),
  free_shipping_minimum_paise INTEGER NOT NULL CHECK (free_shipping_minimum_paise >= 0)
) STRICT;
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
CREATE TABLE refunds (
  id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
  provider TEXT NOT NULL,
  provider_refund_id TEXT,
  order_id TEXT NOT NULL REFERENCES payments (order_id) ON DELETE RESTRICT,
  provider_payment_id TEXT NOT NULL,
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  reason TEXT NOT NULL DEFAULT 'payment_review' CHECK (reason IN ('payment_review', 'cancellation')),
  attempted_at INTEGER,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  confirmed_at INTEGER,
  UNIQUE (provider, provider_refund_id),
  CHECK (confirmed_at IS NULL OR provider_refund_id IS NOT NULL),
  CHECK (reason = 'cancellation' OR confirmed_at IS NOT NULL)
) STRICT;
CREATE INDEX refunds_order ON refunds (order_id);
CREATE UNIQUE INDEX refunds_cancellation_order ON refunds (order_id) WHERE reason = 'cancellation';
CREATE INDEX refunds_cancellation_pending ON refunds (provider, attempted_at)
  WHERE reason = 'cancellation' AND confirmed_at IS NULL;
CREATE TABLE shipments (
  order_id TEXT PRIMARY KEY NOT NULL REFERENCES orders (id) ON DELETE RESTRICT,
  carrier TEXT NOT NULL,
  waybill TEXT,
  state TEXT NOT NULL CHECK (state IN ('booking', 'booked', 'review')),
  review_reason TEXT CHECK (review_reason IN ('missing_details', 'waybill_unavailable', 'booking_unconfirmed', 'order_changed')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  attempted_at INTEGER NOT NULL DEFAULT (unixepoch()),
  booked_at INTEGER,
  packing_started_at INTEGER CHECK (
    packing_started_at IS NULL OR (state = 'booked' AND packing_started_at >= booked_at)
  ),
  packed_at INTEGER CHECK (
    packed_at IS NULL OR (packing_started_at IS NOT NULL AND packed_at >= packing_started_at)
  ),
  UNIQUE (carrier, waybill),
  CHECK ((state = 'booked') = (booked_at IS NOT NULL)),
  CHECK (state <> 'booked' OR waybill IS NOT NULL),
  CHECK ((state = 'review') = (review_reason IS NOT NULL))
) STRICT;
CREATE INDEX shipments_booking_attempt ON shipments (attempted_at) WHERE state = 'booking';
CREATE TABLE shopper_users (
  "id" text not null primary key,
  "name" text not null,
  "email" text not null unique,
  "emailVerified" integer not null,
  "image" text,
  "createdAt" date not null,
  "updatedAt" date not null,
  "phoneNumber" text unique,
  "phoneNumberVerified" integer
);
CREATE TABLE shopper_sessions (
  "id" text not null primary key,
  "expiresAt" date not null,
  "token" text not null unique,
  "createdAt" date not null,
  "updatedAt" date not null,
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references "shopper_users" ("id") on delete cascade
);
CREATE TABLE shopper_auth_accounts (
  "id" text not null primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references "shopper_users" ("id") on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" date,
  "refreshTokenExpiresAt" date,
  "scope" text,
  "password" text,
  "createdAt" date not null,
  "updatedAt" date not null
);
CREATE TABLE shopper_verifications (
  "id" text not null primary key,
  "identifier" text not null,
  "value" text not null,
  "expiresAt" date not null,
  "createdAt" date not null,
  "updatedAt" date not null
);
CREATE TABLE shopper_passkeys (
  "id" text not null primary key,
  "name" text,
  "publicKey" text not null,
  "userId" text not null references "shopper_users" ("id") on delete cascade,
  "credentialID" text not null,
  "counter" integer not null,
  "deviceType" text not null,
  "backedUp" integer not null,
  "transports" text,
  "createdAt" date,
  "aaguid" text
);
CREATE INDEX "shopper_sessions_userId_idx" on "shopper_sessions" ("userId");
CREATE INDEX "shopper_auth_accounts_userId_idx" on "shopper_auth_accounts" ("userId");
CREATE INDEX "shopper_verifications_identifier_idx" on "shopper_verifications" ("identifier");
CREATE INDEX "shopper_passkeys_userId_idx" on "shopper_passkeys" ("userId");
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
CREATE TABLE shopper_qa_codes (
  destination TEXT PRIMARY KEY NOT NULL,
  code TEXT NOT NULL,
  expires_at INTEGER NOT NULL
) STRICT;
CREATE TABLE shopper_code_usage (
  channel TEXT NOT NULL CHECK (channel IN ('email', 'sms')),
  day INTEGER NOT NULL CHECK (day >= 0),
  sends INTEGER NOT NULL CHECK (sends > 0),
  PRIMARY KEY (channel, day)
) STRICT;
