import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { catalogDatabase } from "../../config/runtime.server";
import { canAccessStaff } from "../../lib/staff-access.server";
import { returnPolicySchema } from "./return-policy-schema";
import { readReturnPolicy, writeReturnPolicy } from "./return-policy.server";

export const loadReturnPolicy = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, no-store");
  if (!(await canAccessStaff())) {
    setResponseStatus(403);
    return { status: "forbidden" } as const;
  }
  const db = catalogDatabase();
  if (db) {
    try {
      const policy = await readReturnPolicy(db);
      if (policy) return { status: "ready", policy } as const;
    } catch {
      console.error("Could not load return policy");
    }
  }
  setResponseStatus(503);
  return { status: "unavailable" } as const;
});

export const saveReturnPolicy = createServerFn({ method: "POST" })
  .validator(returnPolicySchema)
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
        return await writeReturnPolicy(db, data);
      } catch {
        console.error("Could not save return policy");
      }
    }
    setResponseStatus(503);
    return { status: "unavailable" } as const;
  });
