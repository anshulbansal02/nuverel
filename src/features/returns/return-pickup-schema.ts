import { z } from "zod";
import { orderReference } from "../guest-orders/contacts";

export const returnPickupSchema = z.object({
  reference: orderReference,
  returnId: z.uuid(),
  action: z.enum(["book", "check"]),
});

export type ReturnPickupAction = z.infer<typeof returnPickupSchema>;
