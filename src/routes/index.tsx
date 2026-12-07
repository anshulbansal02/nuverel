import { createFileRoute } from "@tanstack/react-router";

import { Link } from "../lib/ui/link";
import { Page, PageTitle, Stack } from "../lib/ui/page";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const { catalog } = Route.useRouteContext();
  return (
    <Page>
      <Stack>
        <PageTitle>Shop</PageTitle>
        {catalog.map((product) => (
          <Link key={product.slug} to="/products/$slug" params={{ slug: product.slug }}>
            {product.name}
          </Link>
        ))}
      </Stack>
    </Page>
  );
}
