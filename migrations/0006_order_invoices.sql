-- Migration number: 0006 	 2026-12-09T10:40:13.048Z
CREATE TABLE order_invoices (
  order_id TEXT PRIMARY KEY NOT NULL REFERENCES orders (id) ON DELETE RESTRICT,
  number TEXT COLLATE NOCASE NOT NULL CHECK (
    length(number) BETWEEN 1 AND 16 AND number NOT GLOB '*[^A-Za-z0-9/-]*'
  ),
  issued_on TEXT NOT NULL CHECK (date(issued_on, '+0 days') IS issued_on),
  financial_year INTEGER GENERATED ALWAYS AS (
    CAST(strftime('%Y', date(issued_on, 'start of month', '-3 months')) AS INTEGER)
  ) VIRTUAL NOT NULL,
  recorded_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE (financial_year, number)
) STRICT;
