import { createFileRoute } from "@tanstack/react-router";

import { BagContents } from "../features/bag/bag-contents";
import { Link } from "../lib/ui/link";
import { Page, PageTitle, Stack } from "../lib/ui/page";

export const Route = createFileRoute("/bag")({
  head: () => ({ meta: [{ title: "Bag | Nuverel" }] }),
  component: BagRoute,
});

function BagRoute() {
  return (
    <Page>
      <Stack>
        <PageTitle>Your bag</PageTitle>
        <BagContents />
        <Link to="/">Continue shopping</Link>
      </Stack>
    </Page>
  );
}
