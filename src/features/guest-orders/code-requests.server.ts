import { codeAttempts, codeLifetimeSeconds } from "./auth-options.server";
import { guestAuthRuntime, shopperAuth } from "./auth-runtime.server";
import {
  checkoutProofCookie,
  encodeHex,
  existingCheckoutProof,
  newCheckoutProof,
  proofDigest,
} from "./checkout-proof.server";
import { codeRequest, codeResendSeconds, type Contact } from "./contacts";
import { deliverShopperEmail } from "./email-delivery.server";
import { shopperCodeEmail } from "./email-messages.server";
import { claimOrder, findClaimableOrder, hasClaimedOrders } from "./order-access.server";

type Runtime = NonNullable<ReturnType<typeof guestAuthRuntime>>;
const dailySmsLimit = 50;
const dailyEmailLimit = 50;
const monthlyEmailLimit = 1000;

export function privateReply(payload: object, status = 200, cookies: string[] = []) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return Response.json(payload, { status, headers });
}

async function contactKey(contact: Contact, secret: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`shopper-code:${contact.channel}:${contact.destination}`),
  );
  return encodeHex(new Uint8Array(signature));
}

async function reserveSms(db: D1Database) {
  const result = await db
    .prepare(`INSERT INTO shopper_sms_usage (day, sends) VALUES (unixepoch() / 86400, 1)
    ON CONFLICT(day) DO UPDATE SET sends = sends + 1 WHERE sends < ?`)
    .bind(dailySmsLimit)
    .run();
  return result.meta.changes === 1;
}

async function reserveEmail(db: D1Database) {
  const result = await db
    .prepare(`INSERT INTO shopper_email_usage (day, sends)
    SELECT unixepoch() / 86400, 1
    WHERE (SELECT COALESCE(SUM(sends), 0) FROM shopper_email_usage
      WHERE day >= unixepoch('start of month') / 86400) < ?
    ON CONFLICT(day) DO UPDATE SET sends = sends + 1 WHERE sends < ?`)
    .bind(monthlyEmailLimit, dailyEmailLimit)
    .run();
  return result.meta.changes === 1;
}

async function sendCode(request: Request, runtime: Runtime, contact: Contact, reference?: string) {
  const { db, origin, secret, contacts } = runtime;
  const challenge = crypto.randomUUID();
  const originalProof = existingCheckoutProof(request);
  const proof = originalProof ?? newCheckoutProof();
  const cookies = originalProof
    ? []
    : [checkoutProofCookie(proof, origin.protocol === "https:", codeLifetimeSeconds)];
  const response = privateReply({ challenge }, 202, cookies);
  if (!contacts.has(contact.destination) || (reference && !originalProof)) return response;
  const browserDigest = await proofDigest(proof);
  const orderId = reference
    ? await findClaimableOrder(db, reference, browserDigest, contact)
    : null;
  if (reference ? !orderId : !(await hasClaimedOrders(db, contact))) return response;

  const key = await contactKey(contact, secret);
  const { meta } = await db
    .prepare(`INSERT INTO shopper_code_requests
    (destination_key, challenge_id, order_id, browser_digest, sent_at, expires_at)
    VALUES (?, ?, ?, ?, unixepoch(), unixepoch() + ?)
    ON CONFLICT (destination_key) DO UPDATE SET challenge_id = excluded.challenge_id,
      order_id = excluded.order_id, browser_digest = excluded.browser_digest, sent_at = excluded.sent_at,
      expires_at = excluded.expires_at, attempts = 0, in_use = 0
    WHERE (in_use = 0 AND sent_at <= unixepoch() - ?) OR expires_at <= unixepoch()`)
    .bind(key, challenge, orderId, browserDigest, codeLifetimeSeconds, codeResendSeconds)
    .run();
  if (meta.changes !== 1) return response;
  const allowed =
    contact.channel === "sms" ? await reserveSms(db) : !runtime.email || (await reserveEmail(db));
  if (!allowed) {
    await invalidateChallenge(db, challenge);
    return response;
  }
  const auth = shopperAuth(runtime);
  try {
    if (contact.channel === "sms") {
      await auth.api.sendPhoneNumberOTP({ body: { phoneNumber: contact.destination } });
    } else {
      const body = { email: contact.destination, type: "sign-in" as const };
      if (runtime.email) {
        const code = await auth.api.createVerificationOTP({ body });
        await deliverShopperEmail(runtime.email, shopperCodeEmail(contact.destination, code));
      } else {
        await auth.api.sendVerificationOTP({ body });
      }
    }
  } catch {
    await invalidateChallenge(db, challenge);
    if (contact.channel === "email" && runtime.email) {
      console.error("Shopper email was not accepted", { provider: runtime.email.provider });
    }
  }
  return response;
}

function invalidateChallenge(db: D1Database, challenge: string) {
  return db
    .prepare("UPDATE shopper_code_requests SET attempts = ? WHERE challenge_id = ?")
    .bind(codeAttempts, challenge)
    .run();
}

async function verifyCode(
  request: Request,
  runtime: Runtime,
  contact: Contact,
  challenge: string,
  code: string,
) {
  const invalid = () => privateReply({ status: "invalidCode" }, 400);
  const proof = existingCheckoutProof(request);
  if (!proof) return invalid();
  const { db, secret } = runtime;
  const digest = await proofDigest(proof);
  const destinationKey = await contactKey(contact, secret);
  const active = await db
    .prepare(`UPDATE shopper_code_requests SET attempts = attempts + 1, in_use = 1
    WHERE destination_key = ? AND challenge_id = ? AND browser_digest = ?
    AND expires_at > unixepoch() AND in_use = 0 AND attempts < ?
    RETURNING order_id AS orderId`)
    .bind(destinationKey, challenge, digest, codeAttempts)
    .first<{ orderId: string | null }>();
  if (!active) return invalid();

  const auth = shopperAuth(runtime);
  const headers = request.headers;
  try {
    const result =
      contact.channel === "sms"
        ? await auth.api.verifyPhoneNumber({
            body: { phoneNumber: contact.destination, code },
            headers,
            returnHeaders: true,
          })
        : await auth.api.signInEmailOTP({
            body: { email: contact.destination, otp: code },
            headers,
            returnHeaders: true,
          });
    const userId = result.response.user?.id;
    await db.batch([
      db.prepare("DELETE FROM shopper_code_requests WHERE challenge_id = ?").bind(challenge),
      db.prepare("DELETE FROM shopper_qa_codes WHERE destination = ?").bind(contact.destination),
    ]);
    if (!userId) return invalid();
    if (active.orderId && !(await claimOrder(db, active.orderId, digest, userId, contact))) {
      return privateReply({ status: "claimExpired" }, 409);
    }
    return privateReply({ status: "signedIn" }, 200, result.headers.getSetCookie());
  } catch {
    return invalid();
  } finally {
    await db
      .prepare("UPDATE shopper_code_requests SET in_use = 0 WHERE challenge_id = ?")
      .bind(challenge)
      .run();
  }
}

export async function handleCodeRequest(request: Request, runtime: Runtime, body: unknown) {
  const input = codeRequest.safeParse(body);
  if (!input.success) return privateReply({ status: "invalid" }, 400);
  const action = input.data;
  return action.action === "send"
    ? sendCode(request, runtime, action.contact, action.reference)
    : verifyCode(request, runtime, action.contact, action.challenge, action.code);
}
