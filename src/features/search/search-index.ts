import { create, insertMultiple, search } from "@orama/orama";

import type { Catalog } from "../catalog/catalog";
import { matchesSearchFilters, type ProductSearch } from "./search";

function normalizeQuery(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\bco[\s\p{Dash_Punctuation}]*ord\b/gu, "co-ord")
    .trim();
}

async function buildSearch(catalog: Catalog) {
  const categories = new Map(
    catalog.sections.flatMap(({ categories, label }) =>
      categories.map((category) => [category.id, `${category.label} ${label}`] as const),
    ),
  );
  const index = create({
    schema: { name: "string", category: "string", colour: "string", description: "string" },
  });
  await insertMultiple(
    index,
    catalog.products.map((product) => ({
      id: product.slug,
      name: normalizeQuery(product.name),
      category: normalizeQuery(categories.get(product.categoryId) ?? ""),
      colour: normalizeQuery(product.colours.map(({ label }) => label).join(" ")),
      description: normalizeQuery(product.description),
    })),
  );
  return index;
}

const indexes = new WeakMap<Catalog, ReturnType<typeof buildSearch>>();

export function prepareProductSearch(catalog: Catalog) {
  const existing = indexes.get(catalog);
  if (existing) return existing;
  const index = buildSearch(catalog).catch((error: unknown) => {
    indexes.delete(catalog);
    throw error;
  });
  indexes.set(catalog, index);
  return index;
}

export async function findProducts(catalog: Catalog, filters: ProductSearch, limit?: number) {
  const term = normalizeQuery(filters.q ?? "");
  if (!term || !catalog.products.length) return [];
  const index = await prepareProductSearch(catalog);
  const hasFilters = Boolean(filters.category || filters.size || filters.colour);
  const { hits } = await search(index, {
    term,
    limit: hasFilters ? catalog.products.length : (limit ?? catalog.products.length),
    tolerance: term.length < 4 ? 0 : term.length < 5 ? 1 : 2,
    threshold: 0,
    boost: { name: 5, category: 3, colour: 2, description: 1 },
  });
  const productBySlug = new Map(catalog.products.map((product) => [product.slug, product]));
  const matches = hits.flatMap(({ id }) => {
    const product = productBySlug.get(id);
    return product && matchesSearchFilters(product, filters) ? [product] : [];
  });
  return limit === undefined ? matches : matches.slice(0, limit);
}
