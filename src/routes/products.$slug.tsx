import { createFileRoute, notFound } from "@tanstack/react-router";

import { ProductDetails } from "../features/catalog/product";
import { Link } from "../lib/ui/link";
import { Page, PageTitle, Stack } from "../lib/ui/page";

export const Route = createFileRoute("/products/$slug")({
  loader: ({ params, context }) => {
    const product = context.catalog.find(({ slug }) => slug === params.slug);
    if (!product) throw notFound();
    return product;
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData ? `${loaderData.name} | Nuverel` : "Product unavailable | Nuverel" },
    ],
  }),
  component: ProductRoute,
  notFoundComponent: ProductNotFound,
});

function ProductRoute() {
  return <ProductDetails product={Route.useLoaderData()} />;
}

function ProductNotFound() {
  return (
    <Page>
      <Stack>
        <PageTitle>Product unavailable</PageTitle>
        <Link to="/">Continue shopping</Link>
      </Stack>
    </Page>
  );
}
