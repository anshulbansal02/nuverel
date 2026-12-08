import { createFileRoute } from "@tanstack/react-router";

import { storefrontPageTitle } from "../config/branding";
import { loadCheckoutConfiguration } from "../features/checkout/checkout-availability";
import { CheckoutPage, checkoutTitle } from "../features/checkout/checkout-page";

export const Route = createFileRoute("/checkout")({
  head: () => ({ meta: [{ title: storefrontPageTitle(checkoutTitle.defaultMessage) }] }),
  loader: () => loadCheckoutConfiguration(),
  component: CheckoutRoute,
});

function CheckoutRoute() {
  return <CheckoutPage {...Route.useLoaderData()} />;
}
