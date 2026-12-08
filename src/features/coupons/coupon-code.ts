import { z } from "zod";

export const couponCodeMaxLength = 32;
export const couponCodePattern = /^[A-Za-z0-9-]+$/;
export const couponCode = z
  .string()
  .trim()
  .min(1)
  .max(couponCodeMaxLength)
  .regex(couponCodePattern)
  .toUpperCase();
