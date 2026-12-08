import { createFileRoute, notFound } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { storefrontPageTitle } from "../config/branding";
import { getProductCategory } from "../features/catalog/catalog";
import { catalogMessages } from "../features/catalog/messages";
import { ProductDetails } from "../features/catalog/product";
import { Link } from "../lib/ui/link";
import { Page, PageTitle, Stack } from "../lib/ui/page";

export const Route = createFileRoute("/products/$slug")({
  loader: async ({ params, parentMatchPromise }) => {
    const catalog = (await parentMatchPromise).loaderData;
    if (!catalog) throw notFound();
    const product = catalog.products.find(({ slug }) => slug === params.slug);
    if (!product) throw notFound();
    return { product, category: getProductCategory(catalog, product) };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: storefrontPageTitle(
          loaderData?.product.name ?? catalogMessages.productUnavailable.defaultMessage,
        ),
      },
    ],
  }),
  component: ProductRoute,
  notFoundComponent: ProductNotFound,
});

function ProductRoute() {
  const { product, category } = Route.useLoaderData();
  return (
    <ProductDetails
      key={product.slug}
      product={product}
      categoryLink={
        category && (
          <Link
            to="/shop/$section"
            params={{ section: category.section.slug }}
            search={{ category: category.category.id }}
          >
            {category.category.label}
          </Link>
        )
      }
    />
  );
}

function ProductNotFound() {
  return (
    <Page>
      <Stack>
        <PageTitle>
          <FormattedMessage {...catalogMessages.productUnavailable} />
        </PageTitle>
        <Link to="/">
          <FormattedMessage {...catalogMessages.continueShopping} />
        </Link>
      </Stack>
    </Page>
  );
}
