import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { catalogDatabase } from "../../config/runtime.server";
import { canAccessStaff } from "../../lib/staff-access.server";
import { razorpayTestProvider } from "../checkout/razorpay.server";
import { returnRefundAction } from "./return-refund-action";
import { saveReturnRefund } from "./return-refund-intent.server";
import { checkReturnRefund } from "./return-refund-processing.server";

export const updateStaffReturnRefund = createServerFn({ method: "POST" })
  .validator(returnRefundAction)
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
    const provider = razorpayTestProvider();
    if (db) {
      try {
        if (data.action === "check") {
          if (provider) return await checkReturnRefund(db, provider, data);
        } else if (data.action !== "issue" || provider) {
          return await saveReturnRefund(db, data, provider?.id);
        }
      } catch {
        console.error("Could not update return refund");
      }
    }
    setResponseStatus(503);
    return "unavailable" as const;
  });
