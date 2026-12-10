import { z } from "zod";

export const returnWindowMaxDays = 365;
export const shippingFeeMaxPaise = 2_147_483_647;

const policyFields = {
  windowDays: z.int().min(1).max(returnWindowMaxDays),
  changeOfMindShippingFeePaise: z.int32().nonnegative(),
  version: z.int().positive(),
};

export const returnPolicySchema = z.object(policyFields);
export type ReturnPolicy = z.infer<typeof returnPolicySchema>;

export const returnPolicyFormSchema = z
  .object({
    windowDays: z
      .string()
      .regex(/^\d{1,3}$/)
      .transform(Number),
    shippingFeeRupees: z
      .string()
      .regex(/^\d{1,8}(?:\.\d{1,2})?$/)
      .transform((value) => Math.round(Number(value) * 100)),
    version: policyFields.version,
  })
  .transform(({ windowDays, shippingFeeRupees, version }) => ({
    windowDays,
    changeOfMindShippingFeePaise: shippingFeeRupees,
    version,
  }))
  .pipe(returnPolicySchema);
