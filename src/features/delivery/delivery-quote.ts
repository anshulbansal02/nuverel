export const deliveryQuotePath = "/api/delivery-quote";
export const deliveryPinPattern = /^[0-9]{6}$/;

export type ShippingPolicy = { feePaise: number; freeShippingMinimumPaise: number };

export type DeliveryQuote =
  | ({
      status: "available";
      allowsCod: boolean;
      state: { code: string; name: string };
    } & ShippingPolicy)
  | { status: "unsupported" | "invalid" | "rateLimited" | "unavailable" };

export function shippingChargePaise(policy: ShippingPolicy, merchandisePaise: number) {
  return merchandisePaise >= policy.freeShippingMinimumPaise ? 0 : policy.feePaise;
}
