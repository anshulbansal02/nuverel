import { z } from "zod";

import { catalogDatabase, runtimeConfig } from "../../config/runtime.server";
import { recordCapturedPayment } from "./prepaid-orders.server";
import { razorpayCapture, verifyRazorpaySignature } from "./razorpay.server";
import { boundedBody } from "./request-body.server";

const eventHeader = z.string().min(1).max(128);
const envelope = z.object({ event: z.string(), payload: z.unknown() });
const capturedPayload = z.object({ payment: z.object({ entity: razorpayCapture }) });

function reply(status: number) {
  return new Response(null, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function serveRazorpayWebhook(request: Request) {
  const secret = runtimeConfig.razorpayTestWebhookSecret;
  const db = catalogDatabase();
  if (!db || typeof secret !== "string" || !secret) return reply(404);

  const signature = request.headers.get("X-Razorpay-Signature");
  const eventId = eventHeader.safeParse(request.headers.get("X-Razorpay-Event-Id"));
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature) || !eventId.success) return reply(400);

  const bytes = await boundedBody(request, 32 * 1024)
    ?.arrayBuffer()
    .catch(() => null);
  if (!bytes) return reply(413);
  try {
    if (!(await verifyRazorpaySignature(secret, signature, bytes))) return reply(401);
    const payload = await new Response(bytes).json().catch(() => null);
    const event = envelope.safeParse(payload);
    if (!event.success) return reply(400);
    if (event.data.event !== "payment.captured") return reply(204);
    const capture = capturedPayload.safeParse(event.data.payload);
    if (!capture.success) return reply(400);

    const payment = capture.data.payment.entity;
    await recordCapturedPayment(db, {
      provider: "razorpay",
      eventId: eventId.data,
      sessionId: payment.order_id,
      paymentId: payment.id,
      amount: payment.amount,
    });
    return reply(204);
  } catch {
    console.error("Razorpay webhook could not be processed");
    return reply(503);
  }
}
