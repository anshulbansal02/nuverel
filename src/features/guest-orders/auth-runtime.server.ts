import { z } from "zod";
import { storefrontName } from "../../config/branding";
import { catalogDatabase, runtimeConfig } from "../../config/runtime.server";
import { createShopperAuth } from "./auth-options.server";
import { codeLifetimeSeconds } from "./contacts";
import { emailDeliverySettings } from "./email-delivery.server";

const settings = z.object({
  mode: z.enum(["qa", "stock-local"]),
  origin: z.url().transform((value) => new URL(value)),
  secret: z.string().min(32),
  contacts: z
    .string()
    .min(1)
    .transform((value) => new Set(value.split(",").map((entry) => entry.trim()))),
});

export function guestAuthRuntime() {
  const db = catalogDatabase();
  const bindings = runtimeConfig.guestAuth;
  const config = settings.safeParse(bindings);
  if (!db || !bindings.limiter || !config.success) return null;
  const { mode, origin, secret, contacts } = config.data;
  if (mode === "qa" ? origin.protocol !== "https:" : origin.hostname !== "localhost") return null;
  const configuredEmail = bindings.emailDelivery.provider;
  const email =
    mode === "qa" && configuredEmail !== undefined
      ? emailDeliverySettings.safeParse(bindings.emailDelivery)
      : null;
  if (email && !email.success) return null;
  return { db, origin, secret, contacts, limiter: bindings.limiter, email: email?.data };
}

export function shopperAuth(runtime: NonNullable<ReturnType<typeof guestAuthRuntime>>) {
  const { db, origin, secret, contacts } = runtime;
  return createShopperAuth(db, origin, secret, storefrontName, async (contact, code) => {
    if (!contacts.has(contact.destination)) throw new Error("Code delivery is unavailable");
    await db.batch([
      db.prepare("DELETE FROM shopper_qa_codes WHERE expires_at <= unixepoch()"),
      db
        .prepare(`INSERT INTO shopper_qa_codes (destination, code, expires_at)
        VALUES (?, ?, unixepoch() + ?)
        ON CONFLICT (destination) DO UPDATE SET code = excluded.code, expires_at = excluded.expires_at`)
        .bind(contact.destination, code, codeLifetimeSeconds),
    ]);
  });
}
