import { getRequest } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";

const accessConfig = z.object({
  issuer: z.string().regex(/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/),
  audience: z.string().min(1),
});

let accessKeys: ReturnType<typeof createRemoteJWKSet> | undefined;

function isLocalCatalog(request: Request) {
  if (!import.meta.env.DEV || import.meta.env.MODE !== "stock-local") return false;
  const { hostname } = new URL(request.url);
  return hostname === "localhost" || hostname === "127.0.0.1";
}

export async function canManageCatalog(request = getRequest()) {
  if (isLocalCatalog(request)) return true;

  const config = accessConfig.safeParse({
    issuer: Reflect.get(env, "CATALOG_ACCESS_ISSUER"),
    audience: Reflect.get(env, "CATALOG_ACCESS_AUDIENCE"),
  });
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
