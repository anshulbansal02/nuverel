import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { catalogDatabase } from "../../config/runtime.server";
import { canAccessStaff } from "../../lib/staff-access.server";
import { returnReceiptSchema } from "./return-receipt-schema";
import { recordReturnReceipt } from "./return-receipt.server";

export const saveStaffReturnReceipt = createServerFn({ method: "POST" })
  .validator(returnReceiptSchema)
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
    if (db) {
      try {
        return await recordReturnReceipt(db, data);
      } catch {
        console.error("Could not record return receipt");
      }
    }
    setResponseStatus(503);
    return "unavailable" as const;
  });
