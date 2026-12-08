import { createFileRoute } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { storefrontPageTitle } from "../config/branding";
import { BagContents } from "../features/bag/bag-contents";
import { useBag } from "../features/bag/bag-state";
import { bagMessages } from "../features/bag/messages";
import { catalogMessages } from "../features/catalog/messages";
import { loadCheckoutConfiguration } from "../features/checkout/checkout-availability";
import { DeliveryCheck } from "../features/delivery/delivery-check";
import { loadShippingPolicy } from "../features/delivery/load-shipping-policy";
import { Link } from "../lib/ui/link";
import { Page, PageTitle, Stack } from "../lib/ui/page";

export const Route = createFileRoute("/bag")({
  head: () => ({ meta: [{ title: storefrontPageTitle(bagMessages.title.defaultMessage) }] }),
  loader: async () => {
    const [checkout, shippingPolicy] = await Promise.all([
      loadCheckoutConfiguration(),
      loadShippingPolicy(),
    ]);
    return { ...checkout, shippingPolicy };
  },
  component: BagRoute,
});

function BagRoute() {
  const { lines, subtotalPaise } = useBag();
  const { siteKey: checkoutAvailable, shippingPolicy } = Route.useLoaderData();
  return (
    <Page>
      <Stack>
        <PageTitle>
          <FormattedMessage {...bagMessages.heading} />
        </PageTitle>
        <BagContents />
        {lines.length > 0 ? (
          <DeliveryCheck policy={shippingPolicy} subtotalPaise={subtotalPaise} />
        ) : null}
        {checkoutAvailable && lines.length > 0 ? (
          <Link to="/checkout" variant="primary">
            <FormattedMessage {...bagMessages.checkout} />
          </Link>
        ) : null}
        <Link to="/">
          <FormattedMessage {...catalogMessages.continueShopping} />
        </Link>
      </Stack>
    </Page>
  );
}
