const packingQueues = ["toPack", "readyForPickup"] as const;
export type PackingQueue = (typeof packingQueues)[number];
export const orderQueues = [
  ...packingQueues,
  "cancellationReview",
  "returnReview",
  "returnReceipt",
  "returnRefund",
] as const;
export type OrderQueue = (typeof orderQueues)[number];
