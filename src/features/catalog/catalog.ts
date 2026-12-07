export type ProductPhoto = {
  label: string;
  alt: string;
  src: string;
  srcSet: string;
  thumbnail: string;
};

export type ProductSize = { id: string; label: string; stock: number };

export type Product = {
  slug: string;
  name: string;
  category: string;
  priceInRupees: number;
  color: string;
  description: string;
  photos: [ProductPhoto, ...ProductPhoto[]];
  sizes: ProductSize[];
};

export type Catalog = readonly Product[];
