import { z } from "zod";

import { couponCode } from "./coupon-code";

export const couponTimeZone = "Asia/Kolkata";
export const couponAmountPattern = "[0-9]{1,9}(?:\\.[0-9]{1,2})?";
export const couponLimitPattern = "[0-9]{1,9}";

const amount = z
  .string()
  .trim()
  .regex(new RegExp(`^${couponAmountPattern}$`))
  .transform((value) => Math.round(Number(value) * 100));
const positiveAmount = amount.refine((value) => value > 0);
const date = z.union([z.iso.date(), z.literal("")]);
const limit = z.union([
  z
    .string()
    .trim()
    .regex(new RegExp(`^${couponLimitPattern}$`))
    .transform(Number)
    .refine((value) => value > 0),
  z.literal("").transform(() => null),
]);
const variants = z.array(z.string().min(1).max(128)).max(500).default([]);

export const couponDraft = z.object({
  code: couponCode,
  kind: z.enum(["percentage", "fixed", "buy_get"]),
  value: z.union([positiveAmount, z.literal("").transform(() => null)]),
  maxDiscount: z.union([positiveAmount, z.literal("").transform(() => null)]),
  minSubtotal: z.union([amount, z.literal("").transform(() => 0)]),
  startDate: date,
  endDate: date,
  redemptionLimit: limit,
  phoneLimit: limit,
  includesSale: z.boolean(),
  buyQuantity: limit.default(null),
  getQuantity: limit.default(null),
  buyVariants: variants,
  getVariants: variants,
  separateGroups: z.boolean().default(false),
});

export type CouponDraftInput = z.input<typeof couponDraft>;

const daySeconds = 24 * 60 * 60;

function midnightInIndia(date: string) {
  return Date.parse(`${date}T00:00:00+05:30`) / 1000;
}

export function validateCoupon(input: CouponDraftInput, now = Math.floor(Date.now() / 1000)) {
  const parsed = couponDraft.safeParse(input);
  if (!parsed.success) return { status: "invalid" } as const;
  const { startDate, endDate, maxDiscount, separateGroups, ...terms } = parsed.data;
  const buyGet = terms.kind === "buy_get";
  if (!buyGet && terms.value === null) return { status: "invalid" } as const;
  if (terms.kind === "percentage" && ((terms.value ?? 0) > 10000 || maxDiscount === null)) {
    return { status: "invalidPercentage" } as const;
  }
  if (
    buyGet &&
    (!terms.buyQuantity ||
      !terms.getQuantity ||
      !terms.buyVariants.length ||
      (separateGroups && !terms.getVariants.length))
  )
    return { status: "invalidGroups" } as const;
  const startsAt = startDate ? midnightInIndia(startDate) : now;
  const endsAt = endDate ? midnightInIndia(endDate) + daySeconds : null;
  if (endsAt !== null && (endsAt <= now || endsAt <= startsAt)) {
    return { status: "invalidDates" } as const;
  }
  return {
    status: "valid",
    terms: {
      ...terms,
      startsAt,
      endsAt,
      maxDiscount: terms.kind === "percentage" ? maxDiscount : null,
      value: buyGet ? null : terms.value,
      buyQuantity: buyGet ? terms.buyQuantity : null,
      getQuantity: buyGet ? terms.getQuantity : null,
      buyVariants: buyGet ? [...new Set(terms.buyVariants)] : [],
      getVariants: buyGet && separateGroups ? [...new Set(terms.getVariants)] : [],
    },
  } as const;
}

export type CouponCreate = Extract<ReturnType<typeof validateCoupon>, { status: "valid" }>["terms"];
