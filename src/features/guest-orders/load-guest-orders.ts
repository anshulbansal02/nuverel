import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { z } from "zod";
import { clientIp } from "../../config/runtime.server";
import { canAccessStaff } from "../../lib/staff-access.server";
import { cancelShopperOrder } from "../orders/order-cancellation.server";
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
        return { status: "detail", order } as const;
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

export const cancelGuestOrder = createServerFn({ method: "POST" })
  .validator(orderReference)
  .handler(async ({ data }) => {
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
      return "unavailable" as const;

    try {
      const session = await shopperAuth(runtime).api.getSession({ headers: request.headers });
      if (!session) return "unavailable" as const;
      if (!(await runtime.limiter.limit({ key: clientIp(request) || "local" })).success) {
        return "wait" as const;
      }
      return await cancelShopperOrder(runtime.db, session.user.id, data);
    } catch {
      console.error("Could not process order cancellation");
      return "unavailable" as const;
    }
  });
