import { z } from "zod";
import { orderItemSelection } from "../checkout/checkout";
import { orderReference } from "../guest-orders/contacts";

export const returnReasons = [
  "changeOfMind",
  "fit",
  "damaged",
  "wrongItem",
  "notAsDescribed",
] as const;
const returnReason = z.enum(returnReasons);
export type ReturnReason = z.infer<typeof returnReason>;

export function paysReverseShipping(reason: ReturnReason) {
  return reason === "changeOfMind" || reason === "fit";
}

export const returnNoteLimit = 600;
export const returnRequestSchema = z.object({
  reference: orderReference,
  submissionKey: z.uuid(),
  policyVersion: z.int().positive(),
  reason: returnReason,
  note: z.string().trim().max(returnNoteLimit),
  items: orderItemSelection,
});
export type ReturnRequest = z.infer<typeof returnRequestSchema>;
