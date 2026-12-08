export type CouponTerms = {
  code: string;
  kind: "fixed" | "percentage" | "buy_get";
  value: number | null;
  maxDiscount: number | null;
  minSubtotal: number;
  includesSale: number;
  snapshot: string;
  buyQuantity: number | null;
  getQuantity: number | null;
  buyVariants: string;
  getVariants: string;
};

export const countsAsRedemption = "o.allocation_state IN ('held', 'committed')";

// The write checks the same rules during the order batch, after any competing write.
export const couponTermsQuery = `WITH terms AS (
  SELECT c.code, c.kind, c.value,
    c.max_discount_paise AS maxDiscount, c.min_subtotal_paise AS minSubtotal,
    c.includes_sale AS includesSale, c.buy_quantity AS buyQuantity, c.get_quantity AS getQuantity,
    (SELECT json_group_array(v.variant_id ORDER BY v.variant_id) FROM coupon_variants v
       WHERE v.coupon_code = c.code AND v.role = 'buy') AS buyVariants,
    (SELECT json_group_array(v.variant_id ORDER BY v.variant_id) FROM coupon_variants v
       WHERE v.coupon_code = c.code AND v.role = 'get') AS getVariants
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
    )))
  ) SELECT *, json_array(kind, value, maxDiscount, minSubtotal, includesSale,
      buyQuantity, getQuantity, buyVariants, getVariants) AS snapshot FROM terms`;

export function readCoupon(db: D1Database, code: string, phone?: string) {
  return db
    .prepare(couponTermsQuery)
    .bind(code, phone?.slice(-10) ?? null)
    .first<CouponTerms>();
}

type CouponLine = { id: string; onSale: number; price: number; quantity: number };
type CouponDiscount = {
  discount: number;
  lineDiscounts: Map<string, number>;
  freeQuantities?: Map<string, number>;
};

export function calculateDiscount(coupon: CouponTerms, items: CouponLine[]): CouponDiscount | null {
  const eligible = items.filter((item) => coupon.includesSale || !item.onSale);
  if (coupon.kind === "buy_get") return calculateBuyGet(coupon, eligible);
  const subtotal = eligible.reduce((sum, item) => sum + item.price * item.quantity, 0);
  if (subtotal === 0 || subtotal < coupon.minSubtotal) return null;
  const value = coupon.value ?? 0;
  const discount =
    coupon.kind === "percentage"
      ? Math.min(
          coupon.maxDiscount ?? subtotal,
          Number((BigInt(subtotal) * BigInt(value)) / 10000n),
        )
      : Math.min(value, subtotal);
  return allocateDiscount(discount, eligible);
}

function allocateDiscount(discount: number, eligible: CouponLine[]) {
  if (discount === 0) return null;
  const subtotal = eligible.reduce((sum, item) => sum + item.price * item.quantity, 0);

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

function calculateBuyGet(coupon: CouponTerms, eligible: CouponLine[]) {
  const buyIds = new Set<string>(JSON.parse(coupon.buyVariants));
  const getIds = new Set<string>(JSON.parse(coupon.getVariants));
  const buyQuantity = coupon.buyQuantity ?? 0;
  const buyLines = eligible.filter((item) => buyIds.has(item.id));
  const spend = buyLines.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const buyUnits = buyLines.reduce((sum, item) => sum + item.quantity, 0);
  if (buyUnits < buyQuantity || spend < coupon.minSubtotal) return null;

  const rewardLines = getIds.size ? eligible.filter((item) => getIds.has(item.id)) : buyLines;
  let remaining = coupon.getQuantity ?? 0;
  let spareBuyUnits = buyUnits - buyQuantity;
  let discount = 0;
  const freeQuantities = new Map<string, number>();
  for (const item of [...rewardLines].sort((a, b) => a.price - b.price)) {
    const inBuyGroup = buyIds.has(item.id);
    const free = Math.min(item.quantity, remaining, inBuyGroup ? spareBuyUnits : remaining);
    if (free > 0) freeQuantities.set(item.id, free);
    discount += free * item.price;
    remaining -= free;
    if (inBuyGroup) spareBuyUnits -= free;
    if (remaining === 0) break;
  }
  if (remaining > 0 || discount === 0) return null;

  // Spread the discount across the units that qualified for the offer for later refunds.
  let paidUnits = buyQuantity;
  const paidQuantities = new Map<string, number>();
  for (const item of [...buyLines].sort((a, b) => b.price - a.price)) {
    const paid = Math.min(paidUnits, item.quantity - (freeQuantities.get(item.id) ?? 0));
    paidQuantities.set(item.id, paid);
    paidUnits -= paid;
    if (paidUnits === 0) break;
  }
  const bundle = eligible
    .map((item) => ({
      ...item,
      quantity: (freeQuantities.get(item.id) ?? 0) + (paidQuantities.get(item.id) ?? 0),
    }))
    .filter((item) => item.quantity > 0);
  const allocation = allocateDiscount(discount, bundle);
  return allocation && { ...allocation, freeQuantities };
}
