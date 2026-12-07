import fixture from "../../../fixtures/catalog.json" with { type: "json" };

import type { Catalog, Product } from "./catalog";

function photo(
  productSlug: string,
  { file, label, alt }: (typeof fixture.products)[number]["photos"][number],
) {
  const base = `/mock-media/${productSlug}/${file}`;

  return {
    label,
    alt,
    src: `${base}-640.webp`,
    srcSet: `${base}-160.webp 160w, ${base}-640.webp 640w, ${base}-1120.webp 1120w`,
    thumbnail: `${base}-160.webp`,
  };
}

export const mockCatalog: Catalog = {
  sections: fixture.sections,
  products: fixture.products.map(({ photos, ...product }): Product => {
    const [cover, ...gallery] = photos;
    if (!cover) throw new Error(`Missing sample photo for ${product.slug}`);

    return {
      ...product,
      photos: [photo(product.slug, cover), ...gallery.map((image) => photo(product.slug, image))],
      sizes: fixture.sizes.map((size) => ({
        ...size,
        id: `${product.slug}:${product.color}:${size.label}`,
      })),
    };
  }),
};
