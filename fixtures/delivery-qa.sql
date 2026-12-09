INSERT INTO shipping_policies (id, flat_fee_paise, free_shipping_minimum_paise)
VALUES (1, 10000, 49900)
ON CONFLICT (id) DO NOTHING;

INSERT INTO delivery_zones (id, name, allows_cod)
VALUES ('qa-cod', 'QA delivery with COD', 1), ('qa-prepaid', 'QA prepaid delivery', 0)
ON CONFLICT (id) DO NOTHING;

INSERT INTO delivery_states (code, name)
VALUES ('07', 'Delhi'), ('29', 'Karnataka')
ON CONFLICT (code) DO NOTHING;

INSERT INTO delivery_pins (pin, zone_id, state_code)
VALUES ('110001', 'qa-cod', '07'), ('560001', 'qa-prepaid', '29')
ON CONFLICT (pin) DO UPDATE SET state_code = excluded.state_code
WHERE delivery_pins.state_code IS NULL;
