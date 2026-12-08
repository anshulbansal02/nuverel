import { createFileRoute } from "@tanstack/react-router";

import { loadCheckoutConfiguration } from "../features/checkout/checkout-availability";
import { CheckoutPage } from "../features/checkout/checkout-page";

export const Route = createFileRoute("/checkout")({
  head: () => ({ meta: [{ title: "Checkout | Nuverel" }] }),
  loader: () => loadCheckoutConfiguration(),
  component: CheckoutRoute,
});

function CheckoutRoute() {
  return <CheckoutPage {...Route.useLoaderData()} />;
}
