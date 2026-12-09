-- Migration number: 0007 	 2026-12-09T10:50:27.786Z
CREATE TABLE order_invoices_replacement (
  order_id TEXT PRIMARY KEY NOT NULL REFERENCES orders (id) ON DELETE RESTRICT,
  number TEXT COLLATE NOCASE NOT NULL CHECK (
    length(number) BETWEEN 1 AND 16 AND number NOT GLOB '*[^A-Za-z0-9/-]*'
  ),
  issued_on TEXT CHECK (issued_on IS NULL OR date(issued_on, '+0 days') IS issued_on),
  recorded_at INTEGER NOT NULL DEFAULT (unixepoch()),
  financial_year INTEGER GENERATED ALWAYS AS (
    CAST(strftime('%Y', date(
      COALESCE(issued_on, date(recorded_at, 'unixepoch', '+05:30')),
      'start of month', '-3 months'
    )) AS INTEGER)
  ) VIRTUAL NOT NULL,
  UNIQUE (financial_year, number)
) STRICT;

INSERT INTO order_invoices_replacement (order_id, number, issued_on, recorded_at)
SELECT order_id, number, issued_on, recorded_at FROM order_invoices;
DROP TABLE order_invoices;
ALTER TABLE order_invoices_replacement RENAME TO order_invoices;
CREATE INDEX order_invoices_number ON order_invoices (number);
