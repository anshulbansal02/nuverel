import { z } from "zod";

export const indianMobilePattern = /^(?:\+91(?: |-)?)?[0-9]{10}$/;
export const mobile = z
  .string()
  .trim()
  .regex(indianMobilePattern)
  .transform((phone) => `+91${phone.slice(-10)}`);
export const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email())
  .refine((value) => !value.endsWith(".invalid"));

export const orderReference = z.string().regex(/^[A-F0-9]{32}$/);
export const codeLength = 6;
export const codeLifetimeSeconds = 5 * 60;
export const codeResendSeconds = 60;
const codePattern = new RegExp(`^[0-9]{${codeLength}}$`);
const contact = z
  .string()
  .max(254)
  .trim()
  .transform((value, ctx) => {
    const phone = mobile.safeParse(value);
    if (phone.success) return { channel: "sms", destination: phone.data } as const;
    const address = email.safeParse(value);
    if (address.success) return { channel: "email", destination: address.data } as const;
    ctx.addIssue("Invalid contact");
    return z.NEVER;
  });

export const codeRequest = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send"), contact, reference: orderReference.optional() }),
  z.object({
    action: z.literal("verify"),
    contact,
    challenge: z.uuid(),
    code: z.string().regex(codePattern),
  }),
]);
export type Contact = z.output<typeof contact>;
