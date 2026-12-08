INSERT INTO delivery_zones (id, name, fee_paise, allows_cod)
VALUES ('qa-cod', 'QA delivery with COD', 4900, 1), ('qa-prepaid', 'QA prepaid delivery', 9900, 0)
ON CONFLICT (id) DO NOTHING;

INSERT INTO delivery_pins (pin, zone_id)
VALUES ('110001', 'qa-cod'), ('560001', 'qa-prepaid')
ON CONFLICT (pin) DO NOTHING;
