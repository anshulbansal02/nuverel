import { createFileRoute } from "@tanstack/react-router";

import { loadCheckoutSiteKey } from "../features/checkout/checkout-availability";
import { CheckoutPage } from "../features/checkout/checkout-page";

export const Route = createFileRoute("/checkout")({
  head: () => ({ meta: [{ title: "Checkout | Nuverel" }] }),
  loader: () => loadCheckoutSiteKey(),
  component: CheckoutRoute,
});

function CheckoutRoute() {
  return <CheckoutPage siteKey={Route.useLoaderData()} />;
}
