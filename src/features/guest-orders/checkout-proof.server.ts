import { parse, serialize } from "cookie-es";

const cookieName = "shopper-checkout";
const proofLifetimeSeconds = 30 * 60;

export function existingCheckoutProof(request: Request) {
  const value = parse(request.headers.get("cookie") ?? "")[cookieName];
  return value && /^[a-f0-9]{64}$/.test(value) ? value : null;
}

export function newCheckoutProof() {
  return encodeHex(crypto.getRandomValues(new Uint8Array(32)));
}

export function checkoutProofCookie(value: string, secure: boolean, maxAge = proofLifetimeSeconds) {
  return serialize(cookieName, value, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

export function encodeHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function proofDigest(proof: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(proof));
  return encodeHex(new Uint8Array(bytes));
}

export function prepareCheckoutClaim(db: D1Database, orderId: string, digest: string) {
  return db
    .prepare(`INSERT INTO shopper_order_access (order_id, checkout_digest, expires_at)
    VALUES (?, ?, unixepoch() + ?)`)
    .bind(orderId, digest, proofLifetimeSeconds);
}
