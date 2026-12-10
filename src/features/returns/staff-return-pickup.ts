import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { catalogDatabase, runtimeConfig } from "../../config/runtime.server";
import { canAccessStaff } from "../../lib/staff-access.server";
import { delhiveryStagingBooking } from "../shipping/delhivery.server";
import { returnPickupSchema } from "./return-pickup-schema";
import { manageReturnPickup } from "./return-pickup.server";

export const saveStaffReturnPickup = createServerFn({ method: "POST" })
  .validator(returnPickupSchema)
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
    const carrier = delhiveryStagingBooking(runtimeConfig.delhiveryStaging)?.returnPickupCarrier;
    if (db && carrier) {
      try {
        return await manageReturnPickup(db, carrier, data);
      } catch {
        console.error("Could not update return pickup");
      }
    }
    setResponseStatus(503);
    return "unavailable" as const;
  });
