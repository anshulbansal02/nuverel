import { env } from "cloudflare:workers";

import { catalogDatabase } from "../catalog/catalog-environment.server";
import { deliveryPinPattern, type DeliveryQuote } from "./delivery-quote";

export async function findDeliveryQuote(db: D1Database, pin: string): Promise<DeliveryQuote> {
  if (!deliveryPinPattern.test(pin)) return { status: "invalid" };

  const zone = await db
    .prepare(
      `SELECT z.fee_paise AS feePaise, z.allows_cod AS allowsCod
       FROM delivery_pins p JOIN delivery_zones z ON z.id = p.zone_id WHERE p.pin = ?`,
    )
    .bind(pin)
    .first<{ feePaise: number; allowsCod: number }>();
  return zone
    ? { status: "available", feePaise: zone.feePaise, allowsCod: zone.allowsCod === 1 }
    : { status: "unsupported" };
}

function respond(quote: DeliveryQuote, status = 200) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (status === 429) headers.set("Retry-After", "60");
  return Response.json(quote, { status, headers });
}

export async function serveDeliveryQuote(request: Request) {
  const limiter = Reflect.get(env, "DELIVERY_RATE_LIMIT") as RateLimit | undefined;
  const db = catalogDatabase();
  if (!limiter || !db) return respond({ status: "unavailable" }, 503);

  try {
    const key = request.headers.get("CF-Connecting-IP") || "unknown";
    const { success } = await limiter.limit({ key });
    if (!success) return respond({ status: "rateLimited" }, 429);

    const pin = new URL(request.url).searchParams.get("pin") ?? "";
    const quote = await findDeliveryQuote(db, pin);
    return respond(quote, quote.status === "invalid" ? 400 : 200);
  } catch {
    console.error("Delivery quote failed");
    return respond({ status: "unavailable" }, 503);
  }
}
