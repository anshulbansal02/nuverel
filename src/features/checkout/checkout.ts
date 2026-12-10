import { z } from "zod";

import { couponCodeMaxLength } from "../coupons/coupon-code";
import { deliveryPinPattern } from "../delivery/delivery-quote";
import { email, indianMobilePattern } from "../guest-orders/contacts";

export const checkoutPath = "/api/checkout";
export const checkoutVerificationAction = "place_order";
export const checkoutPhonePattern = indianMobilePattern;
const coupon = z
  .string()
  .trim()
  .max(couponCodeMaxLength)
  .transform((code) => code.toUpperCase() || undefined)
  .optional();
const phone = z.string().trim().regex(checkoutPhonePattern);
const pin = z.string().trim().regex(deliveryPinPattern);
const paymentMethod = z.enum(["cod", "prepaid"]).default("cod");
export const orderItemSelection = z
  .array(z.object({ id: z.string().min(1).max(128), quantity: z.int().min(1).max(99) }))
  .min(1)
  .max(20)
  .refine((lines) => new Set(lines.map(({ id }) => id)).size === lines.length);

export const checkoutRequest = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("review"),
    pin,
    items: orderItemSelection,
    method: paymentMethod,
    phone: phone.optional(),
    coupon,
  }),
  z.object({
    action: z.literal("place"),
    items: orderItemSelection,
    method: paymentMethod,
    coupon,
    key: z.uuid(),
    verificationToken: z.string().min(1).max(2048),
    quote: z.string().regex(/^[a-f0-9]{64}$/),
    address: z.object({
      name: z.string().trim().min(1).max(100),
      phone,
      email: email.optional(),
      line: z.string().trim().min(1).max(240),
      city: z.string().trim().min(1).max(100),
      pin,
    }),
  }),
  z.object({
    action: z.literal(["orderStatus", "paymentStatus"]),
    key: z.uuid(),
    proof: z
      .object({
        orderId: z
          .string()
          .regex(/^order_[a-zA-Z0-9]+$/)
          .max(100),
        paymentId: z
          .string()
          .regex(/^pay_[a-zA-Z0-9]+$/)
          .max(100),
        signature: z.string().regex(/^[a-f0-9]{64}$/i),
      })
      .optional(),
  }),
]);

export type CheckoutRequest = z.infer<typeof checkoutRequest>;
export type CheckoutSubmission = Extract<CheckoutRequest, { action: "place" }>;
export type CheckoutItem = CheckoutSubmission["items"][number];
export type CheckoutAddress = CheckoutSubmission["address"];
export type CheckoutMethod = CheckoutSubmission["method"];
export const checkoutResume = z.object({ key: z.uuid() });

export type CheckoutReview = {
  status: "reviewed";
  items: {
    name: string;
    colour: string;
    size: string;
    id: string;
    quantity: number;
    price: number;
    freeQuantity?: number;
  }[];
  subtotal: number;
  shipping: number;
  deliveryState: string;
  coupon?: { code: string; discount: number };
  total: number;
  quote: string;
};

export type CheckoutResult =
  | CheckoutReview
  | {
      status: "placed";
      reference: string;
      due: number;
      method?: CheckoutMethod;
      items?: CheckoutItem[];
    }
  | {
      status: "paymentReady";
      publicKey: string;
      orderId: string;
      amountPaise: number;
      expiresAt: number;
    }
  | { status: "itemsUnavailable"; items: string[] }
  | { status: "paymentReview"; reference: string }
  | {
      status:
        | "invalid"
        | "unavailable"
        | "rateLimited"
        | "deliveryUnavailable"
        | "codUnavailable"
        | "paymentMinimum"
        | "couponUnavailable"
        | "keyConflict"
        | "challengeRequired"
        | "paymentPending"
        | "orderNotFound"
        | "paymentExpired";
    };
