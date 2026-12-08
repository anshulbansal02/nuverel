import { countsAsRedemption } from "./coupon-discounts.server";
import type { CouponCreate } from "./coupon-draft";

const pageSize = 25;

type CouponRow = Omit<CouponCreate, "includesSale" | "buyVariants" | "getVariants"> & {
  active: number;
  includesSale: number;
  redemptions: number;
  buyVariants: number;
  getVariants: number;
};

export async function readCoupons(db: D1Database, after: string | undefined) {
  const { results } = await db
    .prepare(`SELECT c.code, c.kind, c.value,
    c.max_discount_paise AS maxDiscount, c.min_subtotal_paise AS minSubtotal,
    c.starts_at AS startsAt, c.ends_at AS endsAt, c.active, c.includes_sale AS includesSale,
    c.redemption_limit AS redemptionLimit, c.phone_limit AS phoneLimit,
    c.buy_quantity AS buyQuantity, c.get_quantity AS getQuantity,
    (SELECT count(*) FROM coupon_variants WHERE coupon_code = c.code AND role = 'buy') AS buyVariants,
    (SELECT count(*) FROM coupon_variants WHERE coupon_code = c.code AND role = 'get') AS getVariants,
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
  const groups = [
    ...terms.buyVariants.map((id) => ["buy", id]),
    ...terms.getVariants.map((id) => ["get", id]),
  ];
  if (groups.length) {
    const ids = [...new Set([...terms.buyVariants, ...terms.getVariants])];
    const valid = await db
      .prepare(`SELECT count(*) AS count FROM product_variants v
      JOIN product_colors c ON c.id = v.color_id JOIN products p ON p.id = c.product_id
      WHERE v.id IN (SELECT value FROM json_each(?)) AND ${publishedVariants}`)
      .bind(JSON.stringify(ids))
      .first<number>("count");
    if (valid !== ids.length) return { status: "invalidGroups" } as const;
  }
  const insert = db
    .prepare(`INSERT INTO coupons (
    code, kind, value, max_discount_paise, min_subtotal_paise,
    starts_at, ends_at, includes_sale, redemption_limit, phone_limit, buy_quantity, get_quantity
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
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
      terms.buyQuantity,
      terms.getQuantity,
    );
  try {
    if (groups.length) {
      await db.batch([
        insert,
        db
          .prepare(`INSERT INTO coupon_variants (coupon_code, role, variant_id)
        SELECT ?, json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?)`)
          .bind(terms.code, JSON.stringify(groups)),
      ]);
    } else {
      await insert.run();
    }
    return { status: "saved", code: terms.code } as const;
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("UNIQUE constraint failed: coupons.code")
    ) {
      return { status: "duplicate" } as const;
    }
    throw error;
  }
}

const publishedVariants = "p.status = 'published' AND c.active = 1 AND v.active = 1";

export async function readCouponVariants(db: D1Database) {
  const { results } = await db
    .prepare(`SELECT v.id, v.sku, p.name, c.label AS colour, v.size_code AS size
    FROM product_variants v JOIN product_colors c ON c.id = v.color_id
    JOIN products p ON p.id = c.product_id WHERE ${publishedVariants}
    ORDER BY p.name, c.sort_order, v.sort_order, v.id`)
    .all<{ id: string; sku: string; name: string; colour: string; size: string }>();
  return results;
}

export async function changeCouponStatus(db: D1Database, code: string, active: boolean) {
  const saved = await db
    .prepare(`UPDATE coupons SET active = ?
    WHERE code = ? AND (ends_at IS NULL OR ends_at > unixepoch()) RETURNING code`)
    .bind(Number(active), code)
    .first();
  return saved ? ({ status: "saved" } as const) : ({ status: "endedOrMissing" } as const);
}
