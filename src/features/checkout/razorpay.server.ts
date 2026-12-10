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
const paymentId = z.string().regex(/^pay_[a-zA-Z0-9]+$/);
const payment = z.object({
  id: paymentId,
  order_id: orderId,
  amount: z.int().positive(),
  currency: z.string(),
  status: z.string(),
  captured: z.boolean(),
  amount_refunded: z.int().nonnegative(),
});
const payments = z.object({ items: z.array(payment) });
const refundId = z.string().regex(/^rfnd_[a-zA-Z0-9]+$/);
const refund = z.object({
  id: refundId,
  payment_id: paymentId,
  status: z.string(),
  currency: z.string(),
  amount: z.int().positive(),
  receipt: z.string().nullish(),
});
const refunds = z.object({ items: z.array(refund) });
const refundStatus = z.enum(["pending", "processed", "failed"]);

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
  async function request(path: string, body?: object, refundKey?: string): Promise<unknown> {
    const response = await fetch(`https://api.razorpay.com/v1${path}`, {
      method: body ? "POST" : "GET",
      headers: refundKey ? { ...headers, "X-Refund-Idempotency": refundKey } : headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(5_000),
      redirect: "manual",
    });
    if (!response.ok) {
      console.warn("Razorpay rejected a request", { status: response.status });
      throw new Error("Razorpay request failed");
    }
    return response.json();
  }

  return {
    id: "razorpay",
    minimumAmountPaise: 100,
    publicKey: key,
    async createSession({ reference, amountPaise }) {
      return mapOrder(
        await request("/orders", { amount: amountPaise, currency: "INR", receipt: reference }),
      );
    },
    async findSession(reference) {
      const query = new URLSearchParams({ receipt: reference, count: "2" });
      const result = z.object({ items: z.array(order) }).parse(await request(`/orders?${query}`));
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
      const { items } = payments.parse(
        await request(`/orders/${orderId.parse(sessionId)}/payments`),
      );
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
    async processRefund(target) {
      const path = `/payments/${paymentId.parse(target.paymentId)}/refund`;
      const result = refund.parse(
        target.providerRefundId
          ? await request(`${path}s/${refundId.parse(target.providerRefundId)}`)
          : await request(
              path,
              { amount: target.amountPaise, speed: "normal", receipt: target.id },
              target.id,
            ),
      );
      if (
        result.payment_id !== target.paymentId ||
        result.currency !== "INR" ||
        result.amount !== target.amountPaise ||
        (target.providerRefundId && result.id !== target.providerRefundId)
      )
        throw new Error("Razorpay refund needs reconciliation");
      const status = refundStatus.parse(result.status);
      return { id: result.id, status };
    },
    async readRefundBalance(target) {
      const capture = payment.parse(
        await request(`/payments/${paymentId.parse(target.paymentId)}`),
      );
      if (
        capture.id !== target.paymentId ||
        capture.order_id !== target.sessionId ||
        !capture.captured ||
        !["captured", "refunded"].includes(capture.status) ||
        capture.currency !== "INR" ||
        capture.amount !== target.amountPaise ||
        capture.amount_refunded > capture.amount
      )
        return null;
      return capture.amount - capture.amount_refunded;
    },
    async findRefund(target) {
      const { items } = refunds.parse(
        await request(`/payments/${paymentId.parse(target.paymentId)}/refunds?count=100`),
      );
      const matches = items.filter((entry) => entry.receipt === target.id);
      if (!matches.length && items.length < 100) return null;
      const match = matches[0];
      if (
        matches.length !== 1 ||
        !match ||
        match.payment_id !== target.paymentId ||
        match.currency !== "INR" ||
        match.amount !== target.amountPaise
      )
        throw new Error("Razorpay refund needs reconciliation");
      return { id: match.id, status: refundStatus.parse(match.status) };
    },
    async readFullRefund(target) {
      const { items } = payments.parse(
        await request(`/orders/${orderId.parse(target.sessionId)}/payments`),
      );
      const captures = items.filter(
        (entry) => entry.captured || entry.status === "captured" || entry.status === "refunded",
      );
      const capture = captures[0];
      if (
        captures.length !== 1 ||
        !capture ||
        capture.id !== target.paymentId ||
        capture.order_id !== target.sessionId ||
        capture.currency !== "INR" ||
        capture.amount !== target.amountPaise ||
        capture.amount_refunded !== target.amountPaise
      )
        return null;

      const { items: entries } = refunds.parse(
        await request(`/payments/${paymentId.parse(capture.id)}/refunds`),
      );
      const refund = entries.find(
        (entry) =>
          entry.status === "processed" &&
          entry.payment_id === capture.id &&
          entry.currency === "INR" &&
          entry.amount === capture.amount,
      );
      return refund ? { id: refund.id, amountPaise: refund.amount } : null;
    },
  };
}
