CREATE TABLE shopper_email_usage (
  day INTEGER PRIMARY KEY NOT NULL,
  sends INTEGER NOT NULL CHECK (sends > 0)
) STRICT;
