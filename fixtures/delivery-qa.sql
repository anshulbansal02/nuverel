INSERT INTO shipping_policies (id, flat_fee_paise, free_shipping_minimum_paise)
VALUES (1, 10000, 49900)
ON CONFLICT (id) DO NOTHING;

INSERT INTO delivery_zones (id, name, allows_cod)
VALUES ('qa-cod', 'QA delivery with COD', 1), ('qa-prepaid', 'QA prepaid delivery', 0)
ON CONFLICT (id) DO NOTHING;

INSERT INTO delivery_pins (pin, zone_id)
VALUES ('110001', 'qa-cod'), ('560001', 'qa-prepaid')
ON CONFLICT (pin) DO NOTHING;
