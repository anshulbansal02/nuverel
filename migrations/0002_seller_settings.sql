-- Migration number: 0002 	 2026-12-09T09:08:44.723Z
CREATE TABLE seller_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  legal_name TEXT NOT NULL CHECK (length(trim(legal_name)) BETWEEN 1 AND 120),
  gstin TEXT NOT NULL CHECK (
    length(gstin) = 15 AND gstin GLOB '[0-9][0-9]*' AND gstin NOT GLOB '*[^A-Z0-9]*'
  ),
  registered_address TEXT NOT NULL CHECK (length(trim(registered_address)) BETWEEN 1 AND 500),
  version INTEGER NOT NULL CHECK (version > 0)
) STRICT;
