CREATE TABLE delivery_zones (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(trim(id)) > 0),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  fee_paise INTEGER NOT NULL CHECK (fee_paise >= 0),
  allows_cod INTEGER NOT NULL CHECK (allows_cod IN (0, 1))
) STRICT;

CREATE TABLE delivery_pins (
  pin TEXT PRIMARY KEY NOT NULL CHECK (length(pin) = 6 AND pin NOT GLOB '*[^0-9]*'),
  zone_id TEXT NOT NULL REFERENCES delivery_zones (id) ON DELETE RESTRICT
) STRICT;

CREATE INDEX delivery_pins_zone_idx ON delivery_pins (zone_id);
