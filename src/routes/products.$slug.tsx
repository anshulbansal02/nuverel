import { createFileRoute, notFound } from "@tanstack/react-router";

import { mockProduct } from "../features/catalog/mock-product";
import { ProductDetails } from "../features/catalog/product";
import { Link } from "../lib/ui/link";
import { Page, PageTitle, Stack } from "../lib/ui/page";

export const Route = createFileRoute("/products/$slug")({
  loader: ({ params }) => {
    if (params.slug !== mockProduct.slug) throw notFound();

    return mockProduct;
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
        <Link to="/products/$slug" params={{ slug: mockProduct.slug }}>
          View {mockProduct.name.toLowerCase()}
        </Link>
      </Stack>
    </Page>
  );
}
