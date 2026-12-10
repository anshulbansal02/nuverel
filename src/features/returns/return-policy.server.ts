import type { ReturnPolicy } from "./return-policy-schema";

const fields =
  "window_days AS windowDays, change_of_mind_shipping_fee_paise AS changeOfMindShippingFeePaise, version";

export function readReturnPolicy(db: D1Database) {
  return db.prepare(`SELECT ${fields} FROM return_policy WHERE id = 1`).first<ReturnPolicy>();
}

export async function writeReturnPolicy(db: D1Database, policy: ReturnPolicy) {
  const row = await db
    .prepare(`UPDATE return_policy
      SET window_days = ?, change_of_mind_shipping_fee_paise = ?, version = version + 1
      WHERE id = 1 AND version = ? RETURNING ${fields}`)
    .bind(policy.windowDays, policy.changeOfMindShippingFeePaise, policy.version)
    .first<ReturnPolicy>();
  return row ? ({ status: "saved", policy: row } as const) : ({ status: "conflict" } as const);
}
