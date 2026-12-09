import { passkey } from "@better-auth/passkey";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { emailOTP, phoneNumber } from "better-auth/plugins";
import { codeLength, type Contact } from "./contacts";

export const codeLifetimeSeconds = 5 * 60;
export const freshSessionSeconds = 5 * 60;
export const codeAttempts = 5;

export function createShopperAuth(
  database: BetterAuthOptions["database"],
  origin: URL,
  secret: string,
  appName: string,
  deliverCode: (contact: Contact, code: string) => Promise<void>,
) {
  return betterAuth({
    appName,
    baseURL: origin.origin,
    secret,
    database,
    trustedOrigins: [origin.origin],
    advanced: { cookiePrefix: "shopper", useSecureCookies: origin.protocol === "https:" },
    user: { modelName: "shopper_users" },
    account: { modelName: "shopper_auth_accounts" },
    session: {
      modelName: "shopper_sessions",
      expiresIn: 24 * 60 * 60,
      disableSessionRefresh: true,
      freshAge: freshSessionSeconds,
    },
    verification: { modelName: "shopper_verifications" },
    // The application owns rate limits for both HTTP and internal calls.
    rateLimit: { enabled: false },
    logger: { disabled: true },
    plugins: [
      emailOTP({
        otpLength: codeLength,
        expiresIn: codeLifetimeSeconds,
        allowedAttempts: codeAttempts,
        storeOTP: "encrypted",
        async sendVerificationOTP({ email, otp }) {
          await deliverCode({ channel: "email", destination: email }, otp);
        },
      }),
      phoneNumber({
        otpLength: codeLength,
        expiresIn: codeLifetimeSeconds,
        allowedAttempts: codeAttempts,
        signUpOnVerification: { getTempEmail: () => `${crypto.randomUUID()}@shopper.invalid` },
        async sendOTP({ phoneNumber, code }) {
          await deliverCode({ channel: "sms", destination: phoneNumber }, code);
        },
      }),
      passkey({
        rpID: origin.hostname,
        rpName: appName,
        origin: origin.origin,
        authenticatorSelection: { userVerification: "required", residentKey: "required" },
        schema: { passkey: { modelName: "shopper_passkeys" } },
      }),
    ],
  });
}
