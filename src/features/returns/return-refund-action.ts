import { z } from "zod";
import { orderReference } from "../guest-orders/contacts";

const target = { reference: orderReference, returnId: z.uuid() };
const amountPaise = z.int().positive();
export const returnRefundAction = z.discriminatedUnion("action", [
  z.object({ ...target, action: z.literal("issue"), amountPaise }),
  z.object({
    ...target,
    action: z.literal("recordCod"),
    amountPaise,
    manualReference: z.string().trim().min(1).max(100),
    cashCollected: z.literal(true),
  }),
  z.object({ ...target, action: z.literal("close") }),
  z.object({ ...target, action: z.literal("check") }),
]);

export type ReturnRefundAction = z.infer<typeof returnRefundAction>;
