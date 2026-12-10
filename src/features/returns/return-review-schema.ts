import { z } from "zod";
import { orderReference } from "../guest-orders/contacts";

export const declineMessageLimit = 600;
const request = { reference: orderReference, returnId: z.uuid() };

export const returnReviewSchema = z.discriminatedUnion("decision", [
  z.object({ ...request, decision: z.literal("approve") }),
  z.object({
    ...request,
    decision: z.literal("decline"),
    message: z.string().trim().min(1).max(declineMessageLimit),
  }),
]);
export type ReturnReview = z.infer<typeof returnReviewSchema>;

export function returnReviewStatus(
  reviewedAt: number | null,
  declineMessage: string | null,
): "requested" | "approved" | "declined" {
  if (declineMessage !== null) return "declined";
  return reviewedAt === null ? "requested" : "approved";
}
