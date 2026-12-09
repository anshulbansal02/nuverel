import { z } from "zod";

import type { Catalog, Product } from "../catalog/catalog";

export const searchQueryLength = 100;
const facetValue = z.string().trim().min(1).max(128).optional().catch(undefined);

export const productSearch = z.object({
  q: z.string().trim().max(searchQueryLength).optional().catch(undefined),
  category: facetValue,
  size: facetValue,
  colour: facetValue,
});

export type ProductSearch = z.infer<typeof productSearch>;

function optionValue(label: string) {
  return label.normalize("NFKC").trim().toLowerCase();
}

export function matchesSearchFilters(product: Product, { category, size, colour }: ProductSearch) {
  if (category && product.categoryId !== category) return false;
  if (!size && !colour) return true;

  return product.colours.some(
    (variant) =>
      (!colour || optionValue(variant.label) === optionValue(colour)) &&
      variant.sizes.some(
        (option) => option.stock > 0 && (!size || optionValue(option.label) === optionValue(size)),
      ),
  );
}

export function searchFilterOptions(catalog: Catalog) {
  const categories = new Map<string, string>();
  const categoryIds = new Set(catalog.products.map((product) => product.categoryId));
  const sizes = new Map<string, string>();
  const colours = new Map<string, string>();
  for (const section of catalog.sections) {
    for (const { id, label } of section.categories) {
      if (categoryIds.has(id)) categories.set(id, label);
    }
  }
  for (const product of catalog.products) {
    for (const colour of product.colours) {
      for (const size of colour.sizes) {
        if (size.stock > 0) {
          colours.set(optionValue(colour.label), colour.label);
          sizes.set(optionValue(size.label), size.label);
        }
      }
    }
  }
  const options = (values: Map<string, string>) =>
    Array.from(values, ([value, label]) => ({ value, label }));
  return { category: options(categories), size: options(sizes), colour: options(colours) };
}
