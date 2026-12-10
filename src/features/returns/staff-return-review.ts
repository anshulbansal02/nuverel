import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { catalogDatabase } from "../../config/runtime.server";
import { canAccessStaff } from "../../lib/staff-access.server";
import { returnReviewSchema } from "./return-review-schema";
import { decideStaffReturn } from "./return-review.server";

export const saveStaffReturnReview = createServerFn({ method: "POST" })
  .validator(returnReviewSchema)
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
        return await decideStaffReturn(db, data);
      } catch {
        console.error("Could not save return review");
      }
    }
    setResponseStatus(503);
    return "unavailable" as const;
  });
