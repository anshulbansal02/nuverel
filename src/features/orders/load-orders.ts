import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { z } from "zod";

import { catalogDatabase, runtimeConfig } from "../../config/runtime.server";
import { canAccessStaff } from "../../lib/staff-access.server";
import { razorpayTestProvider } from "../checkout/razorpay.server";
import { readStaffReturn } from "../returns/return-review.server";
import { delhiveryStagingBooking } from "../shipping/delhivery.server";
import {
  closeWarehousePickup,
  readPickupOverview,
  scheduleWarehousePickup,
} from "../shipping/pickup-requests.server";
import { resolveShipmentCancellation } from "./order-cancellation.server";
import { orderQueues } from "./order-queue";
import {
  generateOrderInvoiceNumber,
  markShipmentPacked,
  readOrderDetails,
  readOrders,
  reconcileOrderRefund,
  startPackingOrder,
} from "./staff-orders.server";

const reference = z.string().regex(/^[A-F0-9]{32}$/);

export const orderListSearch = z.object({
  before: reference.optional().catch(undefined),
  queue: z.enum(orderQueues).optional().catch(undefined),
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
        const pickupCarrier =
          data.queue === "readyForPickup"
            ? delhiveryStagingBooking(runtimeConfig.delhiveryStaging)?.pickupCarrier
            : undefined;
        const [orders, pickup] = await Promise.all([
          readOrders(db, data.before, data.queue),
          pickupCarrier ? readPickupOverview(db, pickupCarrier) : undefined,
        ]);
        return { status: "ready", ...orders, pickup } as const;
      } catch {
        console.error("Could not load staff orders");
      }
    }
    setResponseStatus(503);
    return { status: "unavailable" } as const;
  });

export const manageWarehousePickup = createServerFn({ method: "POST" })
  .validator(
    z.discriminatedUnion("action", [
      z.object({
        action: z.literal("schedule"),
        date: z.iso.date(),
        time: z.iso.time({ precision: -1 }),
        expectedCount: z.int32().positive(),
      }),
      z.object({ action: z.literal("close"), pickupId: z.uuid(), verifiedClosed: z.literal(true) }),
    ]),
  )
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const request = getRequest();
    if (
      request.headers.get("Origin") !== new URL(request.url).origin ||
      !(await canAccessStaff(request))
    ) {
      setResponseStatus(403);
      return "forbidden" as const;
    }
    const db = catalogDatabase();
    const carrier = delhiveryStagingBooking(runtimeConfig.delhiveryStaging)?.pickupCarrier;
    if (db && carrier) {
      try {
        return data.action === "schedule"
          ? await scheduleWarehousePickup(db, carrier, data)
          : await closeWarehousePickup(db, carrier, data.pickupId);
      } catch {
        console.error("Could not update warehouse pickup");
      }
    }
    return "pickupError" as const;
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
        const [order, returnRequest] = await Promise.all([
          readOrderDetails(db, data),
          readStaffReturn(db, data),
        ]);
        if (order) {
          return {
            status: "ready",
            order,
            returnRequest,
            returnPickupAvailable: Boolean(
              returnRequest && delhiveryStagingBooking(runtimeConfig.delhiveryStaging),
            ),
            onlineRefundAvailable: Boolean(
              returnRequest?.paymentMethod === "prepaid" && razorpayTestProvider(),
            ),
          } as const;
        }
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
  .validator(reference)
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    if (!(await canAccessStaff())) {
      setResponseStatus(403);
      return "forbidden" as const;
    }

    const db = catalogDatabase();
    if (db) {
      try {
        return await markShipmentPacked(db, data);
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

export const recordOrderInvoice = createServerFn({ method: "POST" })
  .validator(
    z.discriminatedUnion("action", [
      z.object({ action: z.literal("generate"), reference }),
      z.object({ action: z.literal("issue"), reference, issuedOn: z.string().max(10) }),
    ]),
  )
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    if (!(await canAccessStaff())) {
      setResponseStatus(403);
      return "forbidden" as const;
    }

    if (data.action === "issue" && !z.iso.date().safeParse(data.issuedOn).success) {
      return "invalidDate" as const;
    }
    const db = catalogDatabase();
    if (db) {
      try {
        return data.action === "generate"
          ? await generateOrderInvoiceNumber(db, data.reference)
          : await startPackingOrder(db, data);
      } catch {
        console.error("Could not record order invoice");
      }
    }
    return "error" as const;
  });
