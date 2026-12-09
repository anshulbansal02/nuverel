import { catalogDatabase, clientIp, runtimeConfig } from "../../config/runtime.server";
import { checkoutRequest, type CheckoutResult } from "./checkout";
import { orderVerificationConfig, verifyOrder } from "./order-verification.server";
import { runCheckout } from "./orders.server";
import { razorpayTestProvider } from "./razorpay.server";
import { boundedBody } from "./request-body.server";
import { guestAuthRuntime } from "../guest-orders/auth-runtime.server";
import {
  checkoutProofCookie,
  existingCheckoutProof,
  newCheckoutProof,
  proofDigest,
} from "../guest-orders/checkout-proof.server";

export function checkoutConfiguration() {
  const siteKey =
    catalogDatabase() && runtimeConfig.checkoutLimiter
      ? (orderVerificationConfig()?.siteKey ?? null)
      : null;
  return {
    siteKey,
    prepaidAvailable: Boolean(siteKey && razorpayTestProvider()),
    guestOrdersAvailable: Boolean(guestAuthRuntime()),
  };
}

function reply(result: CheckoutResult, status = 200, cookie?: string) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  if (status === 429) headers.set("Retry-After", "60");
  if (cookie) headers.append("Set-Cookie", cookie);
  return Response.json(result, { status, headers });
}

export async function serveCheckout(request: Request) {
  const db = catalogDatabase();
  const limiter = runtimeConfig.checkoutLimiter;
  const verification = orderVerificationConfig();
  if (!db || !limiter || !verification) return reply({ status: "unavailable" }, 503);
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    return reply({ status: "invalid" }, 403);
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return reply({ status: "invalid" }, 415);
  }

  try {
    const key = clientIp(request) || "unknown";
    if (!(await limiter.limit({ key })).success) return reply({ status: "rateLimited" }, 429);
    const body = await boundedBody(request, 12 * 1024)
      ?.json()
      .catch(() => null);
    const input = checkoutRequest.safeParse(body);
    if (!input.success) return reply({ status: "invalid" }, 400);
    const auth = guestAuthRuntime();
    const proof = auth ? (existingCheckoutProof(request) ?? newCheckoutProof()) : null;
    const result = await runCheckout(
      db,
      input.data,
      (token) => verifyOrder(verification, request, token),
      razorpayTestProvider(),
      proof && input.data.action === "place" ? await proofDigest(proof) : undefined,
    );
    return reply(
      result,
      result.status === "challengeRequired" ? 403 : 200,
      auth && proof && (input.data.action === "review" || input.data.action === "place")
        ? checkoutProofCookie(proof, auth.origin.protocol === "https:")
        : undefined,
    );
  } catch {
    console.error("Checkout request failed");
    return reply({ status: "unavailable" }, 503);
  }
}
