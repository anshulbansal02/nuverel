import { createFileRoute } from "@tanstack/react-router";

import { storefrontPageTitle } from "../config/branding";
import { loadOrderDetails } from "../features/orders/load-orders";
import {
  OrderDetailsPage,
  OrderDetailsPending,
  orderDetailsTitle,
} from "../features/orders/order-details-page";

export const Route = createFileRoute("/admin/orders_/$reference")({
  loader: {
    handler: ({ params }) => loadOrderDetails({ data: params.reference }),
    staleReloadMode: "blocking",
  },
  gcTime: 0,
  headers: () => ({ "Cache-Control": "private, no-store" }),
  head: () => ({
    meta: [
      { title: storefrontPageTitle(orderDetailsTitle.defaultMessage) },
      { name: "robots", content: "noindex" },
    ],
  }),
  pendingComponent: OrderDetailsPending,
  component: OrderDetailsRoute,
});

function OrderDetailsRoute() {
  return <OrderDetailsPage result={Route.useLoaderData()} />;
}
