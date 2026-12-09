import { catalogDatabase, clientIp, runtimeConfig } from "../../config/runtime.server";
import { deliveryPinPattern, type DeliveryQuote, type ShippingPolicy } from "./delivery-quote";

const shippingFields =
  "s.flat_fee_paise AS feePaise, s.free_shipping_minimum_paise AS freeShippingMinimumPaise";

export function readShippingPolicy(db: D1Database) {
  return db
    .prepare(`SELECT ${shippingFields} FROM shipping_policies s WHERE s.id = 1`)
    .first<ShippingPolicy>();
}

export async function findDeliveryQuote(db: D1Database, pin: string): Promise<DeliveryQuote> {
  if (!deliveryPinPattern.test(pin)) return { status: "invalid" };

  const zone = await db
    .prepare(
      `SELECT ${shippingFields}, z.allows_cod AS allowsCod,
              state.code AS stateCode, state.name AS stateName
       FROM delivery_pins p JOIN delivery_zones z ON z.id = p.zone_id
       JOIN delivery_states state ON state.code = p.state_code
       LEFT JOIN shipping_policies s ON s.id = 1 WHERE p.pin = ?`,
    )
    .bind(pin)
    .first<{
      feePaise: number | null;
      freeShippingMinimumPaise: number | null;
      allowsCod: number;
      stateCode: string;
      stateName: string;
    }>();
  if (!zone) return { status: "unsupported" };
  if (zone.feePaise === null || zone.freeShippingMinimumPaise === null)
    return { status: "unavailable" };
  return {
    status: "available",
    feePaise: zone.feePaise,
    freeShippingMinimumPaise: zone.freeShippingMinimumPaise,
    allowsCod: zone.allowsCod === 1,
    state: { code: zone.stateCode, name: zone.stateName },
  };
}

function respond(quote: DeliveryQuote, status = 200) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (status === 429) headers.set("Retry-After", "60");
  return Response.json(quote, { status, headers });
}

export async function serveDeliveryQuote(request: Request) {
  const limiter = runtimeConfig.deliveryLimiter;
  const db = catalogDatabase();
  if (!limiter || !db) return respond({ status: "unavailable" }, 503);

  try {
    const key = clientIp(request) || "unknown";
    const { success } = await limiter.limit({ key });
    if (!success) return respond({ status: "rateLimited" }, 429);

    const pin = new URL(request.url).searchParams.get("pin") ?? "";
    const quote = await findDeliveryQuote(db, pin);
    return respond(
      quote,
      quote.status === "invalid" ? 400 : quote.status === "unavailable" ? 503 : 200,
    );
  } catch {
    console.error("Delivery quote failed");
    return respond({ status: "unavailable" }, 503);
  }
}
