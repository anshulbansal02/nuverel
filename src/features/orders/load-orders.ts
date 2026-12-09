import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { z } from "zod";

import { catalogDatabase } from "../../config/runtime.server";
import { canAccessStaff } from "../../lib/staff-access.server";
import { razorpayTestProvider } from "../checkout/razorpay.server";
import { resolveShipmentCancellation } from "./order-cancellation.server";
import { packingQueues } from "./order-queue";
import {
  updateShipmentPacking,
  readOrderDetails,
  readOrders,
  reconcileOrderRefund,
} from "./staff-orders.server";

const reference = z.string().regex(/^[A-F0-9]{32}$/);

export const orderListSearch = z.object({
  before: reference.optional().catch(undefined),
  queue: z.enum(packingQueues).optional().catch(undefined),
});

export const loadOrders = createServerFn({ method: "GET" })
  .validator(orderListSearch)
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    if (!(await canAccessStaff())) {
      setResponseStatus(403);
      return { status: "forbidden" } as const;
    }

    const db = catalogDatabase();
    if (db) {
      try {
        return { status: "ready", ...(await readOrders(db, data.before, data.queue)) } as const;
      } catch {
        console.error("Could not load staff orders");
      }
    }
    setResponseStatus(503);
    return { status: "unavailable" } as const;
  });

export const loadOrderDetails = createServerFn({ method: "GET" })
  .validator(z.string().max(80))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    if (!(await canAccessStaff())) {
      setResponseStatus(403);
      return { status: "forbidden" } as const;
    }
    if (!reference.safeParse(data).success) {
      setResponseStatus(404);
      return { status: "missing" } as const;
    }

    const db = catalogDatabase();
    if (db) {
      try {
        const order = await readOrderDetails(db, data);
        if (order) return { status: "ready", order } as const;
        setResponseStatus(404);
        return { status: "missing" } as const;
      } catch {
        console.error("Could not load staff order details");
      }
    }
    setResponseStatus(503);
    return { status: "unavailable" } as const;
  });

export const checkOrderRefund = createServerFn({ method: "POST" })
  .validator(reference)
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    if (!(await canAccessStaff())) {
      setResponseStatus(403);
      return "forbidden" as const;
    }

    const db = catalogDatabase();
    const provider = razorpayTestProvider();
    if (db && provider) {
      try {
        return await reconcileOrderRefund(db, provider, data);
      } catch {
        console.error("Could not check staff order refund");
      }
    }
    return "error" as const;
  });

export const packOrder = createServerFn({ method: "POST" })
  .validator(z.object({ reference, action: z.enum(["start", "finish"]) }))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    if (!(await canAccessStaff())) {
      setResponseStatus(403);
      return "forbidden" as const;
    }

    const db = catalogDatabase();
    if (db) {
      try {
        return await updateShipmentPacking(db, data.reference, data.action);
      } catch {
        console.error("Could not mark shipment packed");
      }
    }
    return "error" as const;
  });

export const confirmShipmentCancellation = createServerFn({ method: "POST" })
  .validator(reference)
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const request = getRequest();
    if (
      request.headers.get("Origin") !== new URL(request.url).origin ||
      !(await canAccessStaff(request))
    ) {
      return "forbidden" as const;
    }
    const db = catalogDatabase();
    if (!db) return "error" as const;
    try {
      return await resolveShipmentCancellation(db, data);
    } catch {
      return "error" as const;
    }
  });
