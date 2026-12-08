import { z } from "zod";

import { runtimeConfig } from "../../config/runtime.server";
import type { PaymentProvider, PaymentSession } from "./payment-provider.server";

const orderId = z.string().regex(/^order_[a-zA-Z0-9]+$/);
const order = z.object({
  id: orderId,
  receipt: z.string(),
  amount: z.int().positive(),
  currency: z.literal("INR"),
});
const payment = z.object({
  id: z.string().regex(/^pay_[a-zA-Z0-9]+$/),
  order_id: orderId,
  amount: z.int().positive(),
  currency: z.string(),
  status: z.string(),
  captured: z.boolean(),
  amount_refunded: z.int().nonnegative(),
});

export const razorpayCapture = payment.extend({
  currency: z.literal("INR"),
  status: z.literal("captured"),
  captured: z.literal(true),
  amount_refunded: z.literal(0),
});

export async function verifyRazorpaySignature(
  secret: string,
  signature: string,
  body: BufferSource,
) {
  if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const bytes = Uint8Array.from(signature.match(/.{2}/g) ?? [], (byte) =>
    Number.parseInt(byte, 16),
  );
  return crypto.subtle.verify("HMAC", key, bytes, body);
}

function mapOrder(value: unknown): PaymentSession {
  const parsed = order.parse(value);
  return { id: parsed.id, reference: parsed.receipt, amountPaise: parsed.amount };
}

export function razorpayTestProvider(): PaymentProvider | null {
  const { key, secret } = runtimeConfig.razorpayTest;
  if (
    typeof key !== "string" ||
    !key.startsWith("rzp_test_") ||
    typeof secret !== "string" ||
    !secret
  ) {
    return null;
  }

  const headers = {
    Authorization: `Basic ${btoa(`${key}:${secret}`)}`,
    "Content-Type": "application/json",
  };
  async function request(path: string, body?: object): Promise<unknown> {
    const operation = body ? "create" : path.endsWith("/payments") ? "payments" : "lookup";
    const response = await fetch(`https://api.razorpay.com/v1/orders${path}`, {
      method: body ? "POST" : "GET",
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(5_000),
      redirect: "manual",
    });
    if (!response.ok) {
      console.warn("Razorpay rejected a request", { operation, status: response.status });
      throw new Error("Razorpay Orders request failed");
    }
    return response.json();
  }

  return {
    id: "razorpay",
    minimumAmountPaise: 100,
    publicKey: key,
    async createSession({ reference, amountPaise }) {
      return mapOrder(
        await request("", { amount: amountPaise, currency: "INR", receipt: reference }),
      );
    },
    async findSession(reference) {
      const query = new URLSearchParams({ receipt: reference, count: "2" });
      const result = z.object({ items: z.array(order) }).parse(await request(`?${query}`));
      const matches = result.items.filter((entry) => entry.receipt === reference);
      if (matches.length > 1) throw new Error("Multiple Razorpay orders share a receipt");
      return matches[0] ? mapOrder(matches[0]) : null;
    },
    verifyProof({ orderId, paymentId, signature }) {
      return verifyRazorpaySignature(
        secret,
        signature,
        new TextEncoder().encode(`${orderId}|${paymentId}`),
      );
    },
    async readPayment(sessionId, amountPaise) {
      const response = await request(`/${orderId.parse(sessionId)}/payments`);
      const { items } = z.object({ items: z.array(payment) }).parse(response);
      const captured = items.filter(
        (entry) => entry.order_id === sessionId && entry.captured && entry.status === "captured",
      );
      if (!captured.length) {
        const authorized = items.some(
          (entry) =>
            entry.order_id === sessionId &&
            entry.status === "authorized" &&
            entry.amount === amountPaise &&
            entry.currency === "INR",
        );
        return { status: authorized ? "pending" : "unpaid" };
      }
      const item = captured[0];
      if (
        captured.length !== 1 ||
        !item ||
        item.currency !== "INR" ||
        item.amount !== amountPaise ||
        item.amount_refunded !== 0
      ) {
        throw new Error("Razorpay captured payment needs reconciliation");
      }
      return { status: "captured", id: item.id };
    },
  };
}
