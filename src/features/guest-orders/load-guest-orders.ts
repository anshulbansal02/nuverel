import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { z } from "zod";
import { clientIp } from "../../config/runtime.server";
import { canAccessStaff } from "../../lib/staff-access.server";
import { cancelShopperOrder } from "../orders/order-cancellation.server";
import { returnRequestSchema } from "../returns/return-request-schema";
import { readShopperReturn, requestShopperReturn } from "../returns/return-requests.server";
import { freshSessionSeconds } from "./auth-options.server";
import { guestAuthRuntime, shopperAuth } from "./auth-runtime.server";
import { listShopperOrders, readShopperOrder } from "./order-access.server";
import { orderReference } from "./contacts";

export const guestOrderSearch = z.object({
  claim: orderReference.optional().catch(undefined),
  order: orderReference.optional().catch(undefined),
  page: z.number().int().min(1).max(1000).optional().catch(undefined),
});

export const guestOrdersAvailable = createServerFn({ method: "GET" }).handler(
  async () => Boolean(guestAuthRuntime()) && (await canAccessStaff()),
);

export const loadGuestOrders = createServerFn({ method: "GET" })
  .validator(guestOrderSearch)
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const runtime = guestAuthRuntime();
    if (!runtime || !(await canAccessStaff())) {
      setResponseStatus(404);
      return { status: "unavailable" } as const;
    }
    try {
      const session = await shopperAuth(runtime).api.getSession({ headers: getRequest().headers });
      if (data.claim || !session) return { status: "signIn" } as const;
      const { db } = runtime;
      const page = data.page ?? 1;
      if (data.order) {
        const order = await readShopperOrder(db, session.user.id, data.order);
        if (!order) setResponseStatus(404);
        const returnRequest = order?.delivered
          ? await readShopperReturn(db, session.user.id, order.reference)
          : null;
        return { status: "detail", order, returnRequest } as const;
      }
      const canSavePasskey =
        Date.now() - session.session.createdAt.getTime() < freshSessionSeconds * 1000;
      return {
        status: "list",
        canSavePasskey,
        page,
        ...(await listShopperOrders(db, session.user.id, (page - 1) * 20)),
      } as const;
    } catch {
      setResponseStatus(503);
      return { status: "unavailable" } as const;
    }
  });

export type GuestOrdersData = Awaited<ReturnType<typeof loadGuestOrders>>;

async function shopperOrderMutation() {
  setResponseHeader("Cache-Control", "private, no-store");
  const request = getRequest();
  const runtime = guestAuthRuntime();
  if (
    !runtime ||
    new URL(request.url).origin !== runtime.origin.origin ||
    request.headers.get("Origin") !== runtime.origin.origin ||
    request.headers.get("Sec-Fetch-Site") === "cross-site" ||
    !(await canAccessStaff(request))
  )
    return { status: "unavailable" } as const;
  const session = await shopperAuth(runtime).api.getSession({ headers: request.headers });
  if (!session) return { status: "unavailable" } as const;
  if (!(await runtime.limiter.limit({ key: clientIp(request) || "local" })).success)
    return { status: "wait" } as const;
  return { status: "ready", db: runtime.db, userId: session.user.id } as const;
}

export const cancelGuestOrder = createServerFn({ method: "POST" })
  .validator(orderReference)
  .handler(async ({ data }) => {
    try {
      const access = await shopperOrderMutation();
      if (access.status !== "ready") return access.status;
      return await cancelShopperOrder(access.db, access.userId, data);
    } catch {
      console.error("Could not process order cancellation");
      return "unavailable" as const;
    }
  });

export const requestGuestReturn = createServerFn({ method: "POST" })
  .validator(returnRequestSchema)
  .handler(async ({ data }) => {
    try {
      const access = await shopperOrderMutation();
      if (access.status !== "ready") return access.status;
      return await requestShopperReturn(access.db, access.userId, data);
    } catch {
      console.error("Could not submit shopper return");
      return "unavailable" as const;
    }
  });
