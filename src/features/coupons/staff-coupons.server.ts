import { countsAsRedemption } from "./coupon-discounts.server";
import type { CouponCreate } from "./coupon-draft";

const pageSize = 25;

type CouponRow = Omit<CouponCreate, "includesSale"> & {
  active: number;
  includesSale: number;
  redemptions: number;
};

export async function readCoupons(db: D1Database, after: string | undefined) {
  const { results } = await db
    .prepare(`SELECT c.code, c.kind, c.value,
    c.max_discount_paise AS maxDiscount, c.min_subtotal_paise AS minSubtotal,
    c.starts_at AS startsAt, c.ends_at AS endsAt, c.active, c.includes_sale AS includesSale,
    c.redemption_limit AS redemptionLimit, c.phone_limit AS phoneLimit,
    (SELECT count(*) FROM orders o WHERE o.coupon_code = c.code AND ${countsAsRedemption}) AS redemptions
    FROM coupons c WHERE c.code > ? ORDER BY c.code LIMIT ?`)
    .bind(after ?? "", pageSize + 1)
    .all<CouponRow>();
  const now = Math.floor(Date.now() / 1000);
  const coupons = results.slice(0, pageSize).map((row) => {
    const ended = row.endsAt !== null && row.endsAt <= now;
    const exhausted = row.redemptionLimit !== null && row.redemptions >= row.redemptionLimit;
    const status = ended
      ? "ended"
      : !row.active
        ? "paused"
        : row.startsAt > now
          ? "scheduled"
          : exhausted
            ? "exhausted"
            : "active";
    return { ...row, status, canChangeStatus: !ended } as const;
  });
  return { coupons, next: results.length > pageSize ? coupons.at(-1)?.code : undefined };
}

export async function insertCoupon(db: D1Database, terms: CouponCreate) {
  const saved = await db
    .prepare(`INSERT INTO coupons (
    code, kind, value, max_discount_paise, min_subtotal_paise,
    starts_at, ends_at, includes_sale, redemption_limit, phone_limit
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT (code) DO NOTHING RETURNING code`)
    .bind(
      terms.code,
      terms.kind,
      terms.value,
      terms.maxDiscount,
      terms.minSubtotal,
      terms.startsAt,
      terms.endsAt,
      Number(terms.includesSale),
      terms.redemptionLimit,
      terms.phoneLimit,
    )
    .first<{ code: string }>();
  return saved
    ? ({ status: "saved", code: saved.code } as const)
    : ({ status: "duplicate" } as const);
}

export async function changeCouponStatus(db: D1Database, code: string, active: boolean) {
  const saved = await db
    .prepare(`UPDATE coupons SET active = ?
    WHERE code = ? AND (ends_at IS NULL OR ends_at > unixepoch()) RETURNING code`)
    .bind(Number(active), code)
    .first();
  return saved ? ({ status: "saved" } as const) : ({ status: "endedOrMissing" } as const);
}
