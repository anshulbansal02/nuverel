import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { storefrontPageTitle } from "../config/branding";
import { searchMessages } from "../features/search/messages";
import { productSearch } from "../features/search/search";
import { SearchResultsPage } from "../features/search/search-results-page";

const rootRoute = getRouteApi("__root__");

export const Route = createFileRoute("/search")({
  validateSearch: productSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ deps, parentMatchPromise }) => {
    const catalog = (await parentMatchPromise).loaderData;
    if (!catalog || !deps.q) return { slugs: [], unavailable: false };
    try {
      const { findProducts } = await import("../features/search/search-index");
      const products = await findProducts(catalog, deps);
      return { slugs: products.map(({ slug }) => slug), unavailable: false };
    } catch {
      return { slugs: [], unavailable: true };
    }
  },
  head: () => ({
    meta: [
      { title: storefrontPageTitle(searchMessages.title.defaultMessage) },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SearchRoute,
});

function SearchRoute() {
  const catalog = rootRoute.useLoaderData();
  const filters = Route.useSearch();
  const { slugs, unavailable } = Route.useLoaderData();
  const navigate = Route.useNavigate();
  const bySlug = new Map(catalog.products.map((product) => [product.slug, product]));
  const products = slugs.flatMap((slug) => bySlug.get(slug) ?? []);

  return (
    <SearchResultsPage
      catalog={catalog}
      filters={filters}
      products={products}
      unavailable={unavailable}
      onSearch={(search) => void navigate({ search, resetScroll: false })}
    />
  );
}
