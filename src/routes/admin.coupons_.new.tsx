import { createFileRoute } from "@tanstack/react-router";

import { storefrontPageTitle } from "../config/branding";
import { NewCouponPage } from "../features/coupons/coupon-form";
import { couponMessages } from "../features/coupons/messages";
import { loadCouponForm } from "../features/coupons/staff-coupons";

export const Route = createFileRoute("/admin/coupons_/new")({
  loader: { handler: () => loadCouponForm(), staleReloadMode: "blocking" },
  headers: () => ({ "Cache-Control": "private, no-store" }),
  head: () => ({
    meta: [
      { title: storefrontPageTitle(couponMessages.create.defaultMessage) },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: NewCouponRoute,
});

function NewCouponRoute() {
  return <NewCouponPage result={Route.useLoaderData()} />;
}
