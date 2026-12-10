-- Migration number: 0010 	 2026-12-10T06:24:11.879Z
CREATE TABLE return_policy (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  window_days INTEGER NOT NULL CHECK (window_days BETWEEN 1 AND 365),
  change_of_mind_shipping_fee_paise INTEGER NOT NULL
    CHECK (change_of_mind_shipping_fee_paise BETWEEN 0 AND 2147483647),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0)
) STRICT;

INSERT INTO return_policy (id, window_days, change_of_mind_shipping_fee_paise)
VALUES (1, 14, 0);
