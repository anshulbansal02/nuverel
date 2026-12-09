export const packingQueues = ["toPack", "readyForPickup"] as const;

export type PackingQueue = (typeof packingQueues)[number];
