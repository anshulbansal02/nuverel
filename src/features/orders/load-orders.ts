import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { z } from "zod";

import { catalogDatabase } from "../../config/runtime.server";
import { canAccessStaff } from "../../lib/staff-access.server";
import { readOrders } from "./orders-list.server";

export const orderListSearch = z.object({
  before: z
    .string()
    .regex(/^[A-F0-9]{32}$/)
    .optional()
    .catch(undefined),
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
        return { status: "ready", ...(await readOrders(db, data.before)) } as const;
      } catch {
        console.error("Could not load staff orders");
      }
    }
    setResponseStatus(503);
    return { status: "unavailable" } as const;
  });
