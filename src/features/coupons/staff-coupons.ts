import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { z } from "zod";

import { catalogDatabase } from "../../config/runtime.server";
import { canAccessStaff } from "../../lib/staff-access.server";
import { couponCode } from "./coupon-code";
import { validateCoupon, type CouponDraftInput } from "./coupon-draft";
import {
  changeCouponStatus,
  insertCoupon,
  readCoupons,
  readCouponVariants,
} from "./staff-coupons.server";

export const couponListSearch = z.object({ after: couponCode.optional().catch(undefined) });

async function couponAdminDatabase() {
  setResponseHeader("Cache-Control", "private, no-store");
  if (!(await canAccessStaff())) {
    setResponseStatus(403);
    return { status: "forbidden" } as const;
  }
  const db = catalogDatabase();
  if (!db) {
    setResponseStatus(503);
    return { status: "unavailable" } as const;
  }
  return { status: "ready", db } as const;
}

export const loadCoupons = createServerFn({ method: "GET" })
  .validator(couponListSearch)
  .handler(async ({ data }) => {
    const access = await couponAdminDatabase();
    if (access.status !== "ready") return access;
    return { status: "ready", ...(await readCoupons(access.db, data.after)) } as const;
  });

export const loadCouponForm = createServerFn({ method: "GET" }).handler(async () => {
  const access = await couponAdminDatabase();
  if (access.status !== "ready") return access;
  return { status: "ready", variants: await readCouponVariants(access.db) } as const;
});

export const createCoupon = createServerFn({ method: "POST" })
  .validator((input: CouponDraftInput) => validateCoupon(input))
  .handler(async ({ data }) => {
    const access = await couponAdminDatabase();
    if (access.status !== "ready") return access;
    if (data.status !== "valid") return data;
    return insertCoupon(access.db, data.terms);
  });

export const setCouponActive = createServerFn({ method: "POST" })
  .validator(z.object({ code: couponCode, active: z.boolean() }))
  .handler(async ({ data }) => {
    const access = await couponAdminDatabase();
    if (access.status !== "ready") return access;
    return changeCouponStatus(access.db, data.code, data.active);
  });
