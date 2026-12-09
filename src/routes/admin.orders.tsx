import { createFileRoute } from "@tanstack/react-router";

import { storefrontPageTitle } from "../config/branding";
import { loadOrders, orderListSearch } from "../features/orders/load-orders";
import { OrdersPage, OrdersPending, ordersTitle } from "../features/orders/orders-page";

export const Route = createFileRoute("/admin/orders")({
  validateSearch: orderListSearch,
  loaderDeps: ({ search }) => ({ before: search.before, queue: search.queue }),
  loader: {
    handler: ({ deps }) => loadOrders({ data: deps }),
    staleReloadMode: "blocking",
  },
  headers: () => ({ "Cache-Control": "private, no-store" }),
  head: () => ({
    meta: [
      { title: storefrontPageTitle(ordersTitle.defaultMessage) },
      { name: "robots", content: "noindex" },
    ],
  }),
  pendingComponent: OrdersPending,
  component: OrdersRoute,
});

function OrdersRoute() {
  const { before, queue } = Route.useSearch();
  return <OrdersPage result={Route.useLoaderData()} before={before} queue={queue} />;
}
