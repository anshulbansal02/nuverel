import { createFileRoute } from "@tanstack/react-router";

import { loadCheckoutAvailability } from "../features/checkout/checkout-availability";
import { CheckoutPage } from "../features/checkout/checkout-page";

export const Route = createFileRoute("/checkout")({
  head: () => ({ meta: [{ title: "Checkout | Nuverel" }] }),
  loader: () => loadCheckoutAvailability(),
  component: CheckoutRoute,
});

function CheckoutRoute() {
  return <CheckoutPage available={Route.useLoaderData()} />;
}
