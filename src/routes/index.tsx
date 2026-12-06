import { createFileRoute } from "@tanstack/react-router";

import { mockProduct } from "../features/catalog/mock-product";
import { Link } from "../lib/ui/link";
import { Page, PageTitle, Stack } from "../lib/ui/page";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return (
    <Page>
      <Stack>
        <PageTitle>Women’s co-ords</PageTitle>
        <Link to="/products/$slug" params={{ slug: mockProduct.slug }}>
          {mockProduct.name}
        </Link>
      </Stack>
    </Page>
  );
}
