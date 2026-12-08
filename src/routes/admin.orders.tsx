import { createFileRoute } from "@tanstack/react-router";

import { loadOrders, orderListSearch } from "../features/orders/load-orders";
import { OrdersPage, OrdersPending, ordersTitle } from "../features/orders/orders-page";

export const Route = createFileRoute("/admin/orders")({
  validateSearch: orderListSearch,
  loaderDeps: ({ search }) => ({ before: search.before }),
  loader: {
    handler: ({ deps }) => loadOrders({ data: deps }),
    staleReloadMode: "blocking",
  },
  headers: () => ({ "Cache-Control": "private, no-store" }),
  head: () => ({
    meta: [
      { title: `${ordersTitle.defaultMessage} | Nuverel` },
      { name: "robots", content: "noindex" },
    ],
  }),
  pendingComponent: OrdersPending,
  component: OrdersRoute,
});

function OrdersRoute() {
  return <OrdersPage result={Route.useLoaderData()} before={Route.useSearch().before} />;
}
