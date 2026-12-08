import { env } from "cloudflare:workers";

import { catalogDatabase } from "../catalog/catalog-environment.server";
import { checkoutRequest, type CheckoutResult } from "./checkout";
import { orderVerificationConfig, verifyOrder } from "./order-verification.server";
import { runCheckout } from "./orders.server";
import { razorpayTestProvider } from "./razorpay.server";

function checkoutLimiter() {
  return Reflect.get(env, "CHECKOUT_RATE_LIMIT") as RateLimit | undefined;
}

export function checkoutConfiguration() {
  const siteKey =
    catalogDatabase() && checkoutLimiter() ? (orderVerificationConfig()?.siteKey ?? null) : null;
  return { siteKey, prepaidAvailable: Boolean(siteKey && razorpayTestProvider()) };
}

async function readCheckoutBody(request: Request): Promise<unknown> {
  const limit = 12 * 1024;
  if (!request.body || Number(request.headers.get("content-length")) > limit) return null;

  let bytes = 0;
  const stream = request.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        if (bytes > limit) controller.error(new Error("Checkout request exceeds limit"));
        else controller.enqueue(chunk);
      },
    }),
  );
  return new Response(stream).json().catch(() => null);
}

function reply(result: CheckoutResult, status = 200) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  if (status === 429) headers.set("Retry-After", "60");
  return Response.json(result, { status, headers });
}

export async function serveCheckout(request: Request) {
  const db = catalogDatabase();
  const limiter = checkoutLimiter();
  const verification = orderVerificationConfig();
  if (!db || !limiter || !verification) return reply({ status: "unavailable" }, 503);
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    return reply({ status: "invalid" }, 403);
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return reply({ status: "invalid" }, 415);
  }

  try {
    const key = request.headers.get("CF-Connecting-IP") || "unknown";
    if (!(await limiter.limit({ key })).success) return reply({ status: "rateLimited" }, 429);
    const input = checkoutRequest.safeParse(await readCheckoutBody(request));
    if (!input.success) return reply({ status: "invalid" }, 400);
    const result = await runCheckout(
      db,
      input.data,
      (token, key) => verifyOrder(verification, request, token, key),
      razorpayTestProvider(),
    );
    return reply(result, result.status === "challengeRequired" ? 403 : 200);
  } catch {
    console.error("Checkout request failed");
    return reply({ status: "unavailable" }, 503);
  }
}
