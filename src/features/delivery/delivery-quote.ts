export const deliveryQuotePath = "/api/delivery-quote";
export const deliveryPinPattern = /^[0-9]{6}$/;

export type DeliveryQuote =
  | { status: "available"; feePaise: number; allowsCod: boolean }
  | { status: "unsupported" | "invalid" | "rateLimited" | "unavailable" };
