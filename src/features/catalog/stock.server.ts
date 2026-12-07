import { getRequest } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";

const accessConfig = z.object({
  issuer: z.string().regex(/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/),
  audience: z.string().min(1),
});

function readAccessConfig() {
  return accessConfig.safeParse({
    issuer: Reflect.get(env, "CATALOG_ACCESS_ISSUER"),
    audience: Reflect.get(env, "CATALOG_ACCESS_AUDIENCE"),
  });
}

let accessKeys: ReturnType<typeof createRemoteJWKSet> | undefined;

export async function canManageStock() {
  const request = getRequest();
  if (import.meta.env.DEV && import.meta.env.MODE === "stock-local") {
    const { hostname } = new URL(request.url);
    if (hostname === "localhost" || hostname === "127.0.0.1") return true;
  }

  const config = readAccessConfig();
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!config.success || !token) return false;

  const { issuer, audience } = config.data;
  accessKeys ??= createRemoteJWKSet(new URL("/cdn-cgi/access/certs", issuer));
  try {
    await jwtVerify(token, accessKeys, {
      issuer,
      audience,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "sub"],
    });
    return true;
  } catch {
    return false;
  }
}

export function catalogDatabase() {
  return Reflect.get(env, "CATALOG_DB") as D1Database | undefined;
}

export type StockRow = {
  id: string;
  sku: string;
  product: string;
  color: string;
  size: string;
  quantity: number;
  version: number;
};

export async function readAvailability() {
  const db = catalogDatabase();
  if (!db) return null;

  const { results } = await db
    .prepare(
      `SELECT v.id, v.stock_available AS quantity
       FROM product_variants AS v
       JOIN product_colors AS c ON c.id = v.color_id
       JOIN products AS p ON p.id = c.product_id
       WHERE p.status = 'published' AND c.active = 1 AND v.active = 1`,
    )
    .all<{ id: string; quantity: number }>();
  return Object.fromEntries(results.map(({ id, quantity }) => [id, quantity]));
}

export async function readStock(db: D1Database) {
  const { results } = await db
    .prepare(
      `SELECT v.id, v.sku, p.name AS product, c.label AS color, v.size_code AS size,
              v.stock_available AS quantity, v.stock_version AS version
       FROM product_variants AS v
       JOIN product_colors AS c ON c.id = v.color_id
       JOIN products AS p ON p.id = c.product_id
       ORDER BY p.name, c.sort_order, v.sort_order, v.id`,
    )
    .all<StockRow>();
  return results;
}

export async function updateStock(
  db: D1Database,
  { id, quantity, version }: Pick<StockRow, "id" | "quantity" | "version">,
) {
  const [update, current] = await db.batch<Pick<StockRow, "quantity" | "version">>([
    db
      .prepare(
        `UPDATE product_variants
         SET stock_available = ?, stock_version = stock_version + 1
         WHERE id = ? AND stock_version = ?`,
      )
      .bind(quantity, id, version),
    db
      .prepare(
        `SELECT stock_available AS quantity, stock_version AS version
         FROM product_variants WHERE id = ?`,
      )
      .bind(id),
  ]);

  const stock = current?.results[0];
  if (!stock) return { status: "missing" } as const;
  return { status: update?.meta.changes === 1 ? "saved" : "conflict", ...stock } as const;
}
