import { createFileRoute } from "@tanstack/react-router";

import { BagContents } from "../features/bag/bag-contents";
import { useBag } from "../features/bag/bag-state";
import { loadCheckoutConfiguration } from "../features/checkout/checkout-availability";
import { DeliveryCheck } from "../features/delivery/delivery-check";
import { Link } from "../lib/ui/link";
import { Page, PageTitle, Stack } from "../lib/ui/page";

export const Route = createFileRoute("/bag")({
  head: () => ({ meta: [{ title: "Bag | Nuverel" }] }),
  loader: () => loadCheckoutConfiguration(),
  component: BagRoute,
});

function BagRoute() {
  const { lines } = useBag();
  const { siteKey: checkoutAvailable } = Route.useLoaderData();
  return (
    <Page>
      <Stack>
        <PageTitle>Your bag</PageTitle>
        <BagContents />
        {lines.length > 0 ? <DeliveryCheck /> : null}
        {checkoutAvailable && lines.length > 0 ? <Link to="/checkout">Checkout</Link> : null}
        <Link to="/">Continue shopping</Link>
      </Stack>
    </Page>
  );
}
