import { clientIp } from "../../config/runtime.server";
import { canAccessStaff } from "../../lib/staff-access.server";
import { boundedBody } from "../checkout/request-body.server";
import { freshSessionSeconds } from "./auth-options.server";
import { guestAuthRuntime, shopperAuth } from "./auth-runtime.server";
import { handleCodeRequest, privateReply } from "./code-requests.server";

const base = "/api/auth";
const methods: Record<string, "GET" | "POST"> = {
  "/passkey/generate-authenticate-options": "GET",
  "/passkey/verify-authentication": "POST",
  "/passkey/generate-register-options": "GET",
  "/passkey/verify-registration": "POST",
  "/sign-out": "POST",
  "/code": "POST",
};
const enrollment = new Set(["/passkey/generate-register-options", "/passkey/verify-registration"]);

export async function serveShopperAuth(request: Request) {
  try {
    const runtime = guestAuthRuntime();
    const url = new URL(request.url);
    const path = url.pathname.slice(base.length);
    if (
      !runtime ||
      url.origin !== runtime.origin.origin ||
      methods[path] !== request.method ||
      !(await canAccessStaff(request))
    ) {
      return privateReply({ status: "unavailable" }, 404);
    }
    const origin = request.headers.get("Origin");
    if (
      (origin && origin !== url.origin) ||
      request.headers.get("Sec-Fetch-Site") === "cross-site" ||
      (request.method === "POST" && origin !== url.origin)
    ) {
      return privateReply({ status: "invalid" }, 403);
    }
    if (!(await runtime.limiter.limit({ key: clientIp(request) || "local" })).success) {
      return privateReply({ status: "wait" }, 429);
    }
    if (request.method === "POST") {
      if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
        return privateReply({ status: "invalid" }, 415);
      }
      const payload = await boundedBody(request, 16 * 1024)
        ?.text()
        .catch(() => null);
      if (payload == null) return privateReply({ status: "invalid" }, 400);
      if (path === "/code") {
        const body = await new Response(payload).json().catch(() => null);
        return await handleCodeRequest(request, runtime, body);
      }
      request = new Request(request.url, {
        method: "POST",
        headers: request.headers,
        body: payload,
      });
    }
    const auth = shopperAuth(runtime);
    if (enrollment.has(path)) {
      const current = await auth.api.getSession({ headers: request.headers });
      if (
        !current ||
        Date.now() - current.session.createdAt.getTime() >= freshSessionSeconds * 1000
      ) {
        return privateReply({ status: "recentSignInRequired" }, 403);
      }
    }
    const result = await auth.handler(request);
    if (!result.ok) return privateReply({ status: "invalid" }, result.status);
    if (path.startsWith("/passkey/verify-") || path === "/sign-out") {
      return privateReply({ success: true }, 200, result.headers.getSetCookie());
    }
    const headers = new Headers(result.headers);
    headers.set("Cache-Control", "private, no-store");
    return new Response(result.body, { status: result.status, headers });
  } catch {
    console.error("Shopper authentication request failed");
    return privateReply({ status: "unavailable" }, 503);
  }
}
