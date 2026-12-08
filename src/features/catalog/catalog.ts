export type ProductPhoto = {
  label: string;
  alt: string;
  src: string;
  srcSet: string;
  thumbnail: string;
};

export type ProductSize = { id: string; label: string; stock: number };
export type ProductColour = {
  id: string;
  label: string;
  priceInRupees: number;
  sizes: ProductSize[];
};

export type Product = {
  slug: string;
  name: string;
  categoryId: string;
  sample?: boolean;
  description: string;
  photos: [ProductPhoto, ...ProductPhoto[]];
  colours: [ProductColour, ...ProductColour[]];
};

export type Category = { id: string; label: string };

export type ShopSection = {
  slug: string;
  label: string;
  categories: readonly Category[];
};

export type Catalog = {
  sections: readonly ShopSection[];
  products: readonly Product[];
};

export function getProductCategory(catalog: Catalog, product: Product) {
  for (const section of catalog.sections) {
    const category = section.categories.find(({ id }) => id === product.categoryId);
    if (category) return { section, category };
  }
}

export function getSectionProducts(catalog: Catalog, section: ShopSection) {
  const categoryIds = new Set(section.categories.map(({ id }) => id));
  return catalog.products.filter(({ categoryId }) => categoryIds.has(categoryId));
}
