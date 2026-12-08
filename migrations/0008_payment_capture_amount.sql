ALTER TABLE payment_events ADD COLUMN captured_amount_paise INTEGER
  CHECK (captured_amount_paise > 0);
