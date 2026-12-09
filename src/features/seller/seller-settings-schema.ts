import { z } from "zod";

export const legalNameLimit = 120;
export const registeredAddressLimit = 500;
export const gstinLength = 15;
export const gstinPattern = "[0-9]{2}[A-Za-z0-9]{13}";

export const sellerSettingsSchema = z.object({
  legalName: z.string().trim().min(1).max(legalNameLimit),
  gstin: z
    .string()
    .trim()
    .length(gstinLength)
    .regex(new RegExp(`^${gstinPattern}$`))
    .toUpperCase(),
  registeredAddress: z.string().trim().min(1).max(registeredAddressLimit),
  version: z.int().nonnegative(),
});

export type SellerSettings = z.infer<typeof sellerSettingsSchema>;
