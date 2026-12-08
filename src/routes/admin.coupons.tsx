import { createFileRoute } from "@tanstack/react-router";

import { storefrontPageTitle } from "../config/branding";
import { CouponsPage } from "../features/coupons/coupons-page";
import { couponMessages } from "../features/coupons/messages";
import { couponListSearch, loadCoupons } from "../features/coupons/staff-coupons";

export const Route = createFileRoute("/admin/coupons")({
  validateSearch: couponListSearch,
  loaderDeps: ({ search }) => search,
  loader: { handler: ({ deps }) => loadCoupons({ data: deps }), staleReloadMode: "blocking" },
  headers: () => ({ "Cache-Control": "private, no-store" }),
  head: () => ({
    meta: [
      { title: storefrontPageTitle(couponMessages.title.defaultMessage) },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CouponListRoute,
});

function CouponListRoute() {
  return <CouponsPage result={Route.useLoaderData()} after={Route.useSearch().after} />;
}
