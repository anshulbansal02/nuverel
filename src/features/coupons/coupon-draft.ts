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

export const couponDraft = z.object({
  code: couponCode,
  kind: z.enum(["percentage", "fixed"]),
  value: positiveAmount,
  maxDiscount: z.union([positiveAmount, z.literal("").transform(() => null)]),
  minSubtotal: z.union([amount, z.literal("").transform(() => 0)]),
  startDate: date,
  endDate: date,
  redemptionLimit: limit,
  phoneLimit: limit,
  includesSale: z.boolean(),
});

export type CouponDraftInput = z.input<typeof couponDraft>;

const daySeconds = 24 * 60 * 60;

function midnightInIndia(date: string) {
  return Date.parse(`${date}T00:00:00+05:30`) / 1000;
}

export function validateCoupon(input: CouponDraftInput, now = Math.floor(Date.now() / 1000)) {
  const parsed = couponDraft.safeParse(input);
  if (!parsed.success) return { status: "invalid" } as const;
  const { startDate, endDate, maxDiscount, ...terms } = parsed.data;
  if (terms.kind === "percentage" && (terms.value > 10000 || maxDiscount === null)) {
    return { status: "invalidPercentage" } as const;
  }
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
    },
  } as const;
}

export type CouponCreate = Extract<ReturnType<typeof validateCoupon>, { status: "valid" }>["terms"];
