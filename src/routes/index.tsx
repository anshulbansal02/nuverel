import { createFileRoute } from "@tanstack/react-router";

import { Page, PageTitle } from "../ui/page";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return (
    <Page>
      <PageTitle>Nuverel</PageTitle>
    </Page>
  );
}
