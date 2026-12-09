import { createFileRoute } from "@tanstack/react-router";
import { storefrontPageTitle } from "../config/branding";
import { guestOrderSearch, loadGuestOrders } from "../features/guest-orders/load-guest-orders";
import { guestOrderMessages } from "../features/guest-orders/messages";
import { GuestOrdersPage } from "../features/guest-orders/orders-page";

export const Route = createFileRoute("/my-orders")({
  validateSearch: guestOrderSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => loadGuestOrders({ data: deps }),
  gcTime: 0,
  headers: () => ({ "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" }),
  head: () => ({
    meta: [
      { title: storefrontPageTitle(guestOrderMessages.title.defaultMessage) },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MyOrdersRoute,
});

function MyOrdersRoute() {
  const { claim } = Route.useSearch();
  return <GuestOrdersPage data={Route.useLoaderData()} claim={claim} />;
}
