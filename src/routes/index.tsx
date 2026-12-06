import { createFileRoute } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { ShopSectionCards } from "../features/catalog/catalog-browse";
import { catalogMessages } from "../features/catalog/messages";
import { Page, PageTitle, Stack } from "../lib/ui/page";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const { catalog } = Route.useRouteContext();
  return (
    <Page width="wide">
      <Stack>
        <PageTitle>
          <FormattedMessage {...catalogMessages.shop} />
        </PageTitle>
        <ShopSectionCards catalog={catalog} />
      </Stack>
    </Page>
  );
}
