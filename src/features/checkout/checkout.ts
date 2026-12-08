import { z } from "zod";

import { deliveryPinPattern } from "../delivery/delivery-quote";

export const checkoutPath = "/api/checkout";
export const checkoutVerificationAction = "place_order";
export const checkoutPhonePattern = /^(?:\+91(?: |-)?)?[0-9]{10}$/;
const pin = z.string().trim().regex(deliveryPinPattern);
const items = z
  .array(z.object({ id: z.string().min(1).max(128), quantity: z.int().min(1).max(99) }))
  .min(1)
  .max(20)
  .refine((lines) => new Set(lines.map(({ id }) => id)).size === lines.length);

export const checkoutRequest = z.discriminatedUnion("action", [
  z.object({ action: z.literal("review"), pin, items }),
  z.object({
    action: z.literal("place"),
    items,
    key: z.uuid(),
    verificationToken: z.string().min(1).max(2048),
    quote: z.string().regex(/^[a-f0-9]{64}$/),
    address: z.object({
      name: z.string().trim().min(1).max(100),
      phone: z.string().trim().regex(checkoutPhonePattern),
      line: z.string().trim().min(1).max(240),
      city: z.string().trim().min(1).max(100),
      region: z.string().trim().min(1).max(100),
      pin,
    }),
  }),
]);

export type CheckoutRequest = z.infer<typeof checkoutRequest>;
export type CheckoutItem = CheckoutRequest["items"][number];
export type CheckoutAddress = Extract<CheckoutRequest, { action: "place" }>["address"];

export type CheckoutReview = {
  status: "reviewed";
  items: {
    name: string;
    colour: string;
    size: string;
    id: string;
    quantity: number;
    price: number;
  }[];
  subtotal: number;
  shipping: number;
  quote: string;
};

export type CheckoutResult =
  | CheckoutReview
  | { status: "placed"; reference: string; due: number }
  | { status: "itemsUnavailable"; items: string[] }
  | {
      status:
        | "invalid"
        | "unavailable"
        | "rateLimited"
        | "deliveryUnavailable"
        | "keyConflict"
        | "challengeRequired";
    };
