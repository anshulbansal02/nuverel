import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { catalogDatabase } from "../../config/runtime.server";
import { canAccessStaff } from "../../lib/staff-access.server";
import { sellerSettingsSchema } from "./seller-settings-schema";
import { readSellerSettings, writeSellerSettings } from "./seller-settings.server";

export const loadSellerSettings = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, no-store");
  if (!(await canAccessStaff())) {
    setResponseStatus(403);
    return { status: "forbidden" } as const;
  }
  const db = catalogDatabase();
  if (db) {
    try {
      return { status: "ready", settings: await readSellerSettings(db) } as const;
    } catch {
      console.error("Could not load seller settings");
    }
  }
  setResponseStatus(503);
  return { status: "unavailable" } as const;
});

export const saveSellerSettings = createServerFn({ method: "POST" })
  .validator(sellerSettingsSchema)
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const request = getRequest();
    if (
      request.headers.get("Origin") !== new URL(request.url).origin ||
      !(await canAccessStaff(request))
    ) {
      setResponseStatus(403);
      return { status: "forbidden" } as const;
    }
    const db = catalogDatabase();
    if (db) {
      try {
        return await writeSellerSettings(db, data);
      } catch {
        console.error("Could not save seller settings");
      }
    }
    setResponseStatus(503);
    return { status: "unavailable" } as const;
  });
