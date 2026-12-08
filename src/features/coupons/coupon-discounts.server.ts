export type CouponTerms = {
  code: string;
  kind: "fixed" | "percentage";
  value: number;
  maxDiscount: number | null;
  minSubtotal: number;
  includesSale: number;
  snapshot: string;
};

export const countsAsRedemption = "o.allocation_state IN ('held', 'committed')";

// The write checks the same rules during the order batch, after any competing write.
export const couponTermsQuery = `SELECT c.code, c.kind, c.value,
    c.max_discount_paise AS maxDiscount, c.min_subtotal_paise AS minSubtotal,
    c.includes_sale AS includesSale,
    json_array(c.kind, c.value, c.max_discount_paise, c.min_subtotal_paise,
      c.includes_sale) AS snapshot
  FROM coupons c CROSS JOIN (SELECT ? AS code, ? AS phone) input
  WHERE c.code = input.code AND c.active = 1
    AND c.starts_at <= unixepoch() AND (c.ends_at IS NULL OR c.ends_at > unixepoch())
    AND (c.redemption_limit IS NULL OR c.redemption_limit > (
      SELECT count(*) FROM orders o WHERE o.coupon_code = input.code
      AND ${countsAsRedemption}
    ))
    AND (c.phone_limit IS NULL OR (input.phone IS NOT NULL AND c.phone_limit > (
      SELECT count(*) FROM orders o WHERE o.coupon_code = input.code
      AND ${countsAsRedemption} AND substr(o.phone, -10) = input.phone
    )))`;

export function readCoupon(db: D1Database, code: string, phone?: string) {
  return db
    .prepare(couponTermsQuery)
    .bind(code, phone?.slice(-10) ?? null)
    .first<CouponTerms>();
}

type CouponLine = { id: string; onSale: number; price: number; quantity: number };

export function calculateDiscount(coupon: CouponTerms, items: CouponLine[]) {
  const eligible = items.filter((item) => coupon.includesSale || !item.onSale);
  const subtotal = eligible.reduce((sum, item) => sum + item.price * item.quantity, 0);
  if (subtotal === 0 || subtotal < coupon.minSubtotal) return null;
  const discount =
    coupon.kind === "percentage"
      ? Math.min(
          coupon.maxDiscount ?? subtotal,
          Number((BigInt(subtotal) * BigInt(coupon.value)) / 10000n),
        )
      : Math.min(coupon.value, subtotal);
  if (discount === 0) return null;

  // Allocate integer paise proportionally, carrying each remainder into the next line.
  // Checkout sorts by variant ID so the same items always get the same allocation.
  const lineDiscounts = new Map<string, number>();
  let remainder = 0n;
  for (const item of eligible) {
    const share = BigInt(discount) * BigInt(item.price * item.quantity) + remainder;
    lineDiscounts.set(item.id, Number(share / BigInt(subtotal)));
    remainder = share % BigInt(subtotal);
  }
  return { discount, lineDiscounts };
}
