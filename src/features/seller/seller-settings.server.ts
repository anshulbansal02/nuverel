import type { SellerSettings } from "./seller-settings-schema";

export function readSellerSettings(db: D1Database) {
  return db
    .prepare(`SELECT legal_name AS legalName, gstin, registered_address AS registeredAddress, version
      FROM seller_settings WHERE id = 1`)
    .first<SellerSettings>();
}

export async function writeSellerSettings(db: D1Database, settings: SellerSettings) {
  const row = await db
    .prepare(`INSERT INTO seller_settings (id, legal_name, gstin, registered_address, version)
      SELECT 1, ?, ?, ?, 1
      WHERE ? = 0 OR EXISTS (SELECT 1 FROM seller_settings WHERE id = 1)
      ON CONFLICT (id) DO UPDATE SET
        legal_name = excluded.legal_name, gstin = excluded.gstin,
        registered_address = excluded.registered_address, version = seller_settings.version + 1
      WHERE seller_settings.version = ?
      RETURNING legal_name AS legalName, gstin, registered_address AS registeredAddress, version`)
    .bind(
      settings.legalName,
      settings.gstin,
      settings.registeredAddress,
      settings.version,
      settings.version,
    )
    .first<SellerSettings>();
  return row ? ({ status: "saved", settings: row } as const) : ({ status: "conflict" } as const);
}
