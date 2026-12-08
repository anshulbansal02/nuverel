import { createFileRoute, notFound } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { storefrontPageTitle } from "../config/branding";
import { getSectionProducts } from "../features/catalog/catalog";
import { SectionContents } from "../features/catalog/catalog-browse";
import { catalogMessages } from "../features/catalog/messages";
import { Link } from "../lib/ui/link";
import { Page, PageTitle, Stack } from "../lib/ui/page";

export const Route = createFileRoute("/shop/$section")({
  validateSearch: (search): { category?: string } =>
    typeof search.category === "string" ? { category: search.category } : {},
  loader: async ({ params, parentMatchPromise }) => {
    const catalog = (await parentMatchPromise).loaderData;
    if (!catalog) throw notFound();
    const section = catalog.sections.find(({ slug }) => slug === params.section);
    if (!section) throw notFound();
    return { section, products: getSectionProducts(catalog, section) };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: storefrontPageTitle(
          loaderData?.section.label ?? catalogMessages.unavailableSection.defaultMessage,
        ),
      },
    ],
  }),
  component: ShopSectionRoute,
  notFoundComponent: SectionNotFound,
});

function ShopSectionRoute() {
  const { section, products } = Route.useLoaderData();
  const { category } = Route.useSearch();
  const current = section.categories.find(({ id }) => id === category);

  return (
    <Page width="wide">
      <Stack>
        <PageTitle>{section.label}</PageTitle>
        <SectionContents
          section={section}
          categoryId={current?.id}
          products={
            current ? products.filter(({ categoryId }) => categoryId === current.id) : products
          }
        />
      </Stack>
    </Page>
  );
}

function SectionNotFound() {
  return (
    <Page>
      <Stack>
        <PageTitle>
          <FormattedMessage {...catalogMessages.unavailableSection} />
        </PageTitle>
        <Link to="/">
          <FormattedMessage {...catalogMessages.continueShopping} />
        </Link>
      </Stack>
    </Page>
  );
}
