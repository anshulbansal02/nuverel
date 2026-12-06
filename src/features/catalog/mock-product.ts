import type { Catalog, Product } from "./catalog";

const slug = "black-embroidered-co-ord";
const color = "Black";

function photo(productSlug: string, file: string, label: string, alt: string) {
  const base = `/mock-media/${productSlug}/${file}`;

  return {
    label,
    alt,
    src: `${base}-640.webp`,
    srcSet: `${base}-160.webp 160w, ${base}-640.webp 640w, ${base}-1120.webp 1120w`,
    thumbnail: `${base}-160.webp`,
  };
}

const products: Omit<Product, "sizes">[] = [
  {
    slug,
    name: "Black embroidered co-ord set",
    categoryId: "co-ords",
    priceInRupees: 2490,
    color,
    description:
      "A relaxed button-front top and straight-leg trousers, finished with contrasting floral embroidery.",
    photos: [
      photo(
        slug,
        "front",
        "Front view",
        "Full-length front view of the black embroidered top and trousers",
      ),
      photo(slug, "side", "Side view", "Side view showing the relaxed fit of the top and trousers"),
      photo(slug, "back", "Back view", "Full-length back view of the black co-ord set"),
      photo(
        slug,
        "embroidery",
        "Embroidery detail",
        "Close-up of the white floral embroidery and button front",
      ),
    ],
  },
  {
    slug: "navy-cotton-kurta",
    name: "Navy cotton kurta",
    categoryId: "kurtas",
    priceInRupees: 1490,
    color: "Navy",
    description: "A navy cotton kurta with a relaxed silhouette.",
    photos: [
      photo("navy-cotton-kurta", "front", "Front view", "Front view of the navy cotton kurta"),
      photo("navy-cotton-kurta", "back", "Back view", "Back view of the navy cotton kurta"),
    ],
  },
  {
    slug: "purple-floral-top",
    name: "Purple floral top",
    categoryId: "tops",
    priceInRupees: 1190,
    color: "Purple",
    description: "A floral top with a tie neckline and wide sleeves.",
    photos: [
      photo("purple-floral-top", "front", "Front view", "Purple floral top with a tie neckline"),
      photo("purple-floral-top", "back", "Back view", "Back view of the purple floral top"),
    ],
  },
  {
    slug: "green-button-up-shirt",
    name: "Green button-up shirt",
    categoryId: "mens-shirts",
    sample: true,
    priceInRupees: 1590,
    color: "Green",
    description: "A green button-up shirt for everyday wear.",
    photos: [
      photo("green-button-up-shirt", "front", "Front view", "Green printed shirt worn open"),
    ],
  },
];

export const mockCatalog: Catalog = {
  sections: [
    {
      slug: "women",
      label: "Women",
      categories: [
        { id: "co-ords", label: "Co-ords" },
        { id: "kurtas", label: "Kurtas" },
        { id: "tops", label: "Tops" },
      ],
    },
    { slug: "men", label: "Men", categories: [{ id: "mens-shirts", label: "Shirts" }] },
  ],
  products: products.map((product) => ({
    ...product,
    sizes: [
      { label: "S", stock: 4 },
      { label: "M", stock: 0 },
      { label: "L", stock: 5 },
      { label: "XL", stock: 2 },
    ].map((size) => ({ ...size, id: `${product.slug}:${product.color}:${size.label}` })),
  })),
};
