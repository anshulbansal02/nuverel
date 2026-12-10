import { z } from "zod";
import { orderReference } from "../guest-orders/contacts";

const count = z.int().min(0).max(99);
const item = z
  .object({ id: z.string().min(1).max(128), received: count, restocked: count })
  .refine(({ received, restocked }) => restocked <= received);

export const returnReceiptSchema = z.object({
  reference: orderReference,
  returnId: z.uuid(),
  items: z
    .array(item)
    .min(1)
    .max(20)
    .refine((items) => new Set(items.map(({ id }) => id)).size === items.length),
});

export type ReturnReceipt = z.infer<typeof returnReceiptSchema>;
