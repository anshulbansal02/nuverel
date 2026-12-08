import { env } from "cloudflare:workers";
import { z } from "zod";

import { checkoutVerificationAction } from "./checkout";

const siteverifyResponse = z.object({
  success: z.boolean(),
  hostname: z.string().optional(),
  action: z.string().optional(),
  "error-codes": z.array(z.string()).optional(),
});
const siteverifyServiceErrors = new Set([
  "internal-error",
  "invalid-input-secret",
  "missing-input-secret",
]);

export type OrderVerification = "verified" | "challengeRequired" | "unavailable";

export function orderVerificationConfig() {
  if (Reflect.get(env, "CHECKOUT_TURNSTILE_TEST") === "true") {
    return {
      siteKey: "1x00000000000000000000AA",
      secret: "1x0000000000000000000000000000000AA",
      test: true,
    };
  }

  const siteKey: unknown = Reflect.get(env, "CHECKOUT_TURNSTILE_SITE_KEY");
  const secret: unknown = Reflect.get(env, "CHECKOUT_TURNSTILE_SECRET");
  if (typeof siteKey !== "string" || !siteKey || typeof secret !== "string" || !secret) {
    return null;
  }
  return { siteKey, secret, test: false };
}

export async function verifyOrder(
  config: NonNullable<ReturnType<typeof orderVerificationConfig>>,
  request: Request,
  token: string,
  submissionKey: string,
): Promise<OrderVerification> {
  if (config.test && token !== "XXXX.DUMMY.TOKEN.XXXX") return "challengeRequired";

  const body = new URLSearchParams({
    secret: config.secret,
    response: token,
    idempotency_key: submissionKey,
  });
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) body.set("remoteip", ip);

  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) return "unavailable";
    const result = siteverifyResponse.safeParse(await response.json());
    if (!result.success) return "unavailable";
    if (!result.data.success) {
      return result.data["error-codes"]?.some((code) => siteverifyServiceErrors.has(code))
        ? "unavailable"
        : "challengeRequired";
    }

    // Cloudflare's dummy validators return example.com and omit the action.
    const matches = config.test
      ? result.data.hostname === "example.com"
      : result.data.hostname === new URL(request.url).hostname &&
        result.data.action === checkoutVerificationAction;
    return matches ? "verified" : "challengeRequired";
  } catch {
    return "unavailable";
  }
}
