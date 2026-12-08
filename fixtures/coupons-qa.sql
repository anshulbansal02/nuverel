INSERT INTO coupons (code, kind, value, max_discount_paise, starts_at)
VALUES ('QA-PERCENT', 'percentage', 1000, 15000, 0)
ON CONFLICT (code) DO NOTHING;

INSERT INTO coupons (code, kind, value, starts_at)
VALUES ('QA-FIXED', 'fixed', 10000, 0)
ON CONFLICT (code) DO NOTHING;
