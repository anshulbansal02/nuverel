import type { Catalog } from "./catalog";

const slug = "black-embroidered-co-ord";
const color = "Black";

function photo(file: string, label: string, alt: string) {
  const base = `/mock-media/${slug}/${file}`;

  return {
    label,
    alt,
    src: `${base}-640.webp`,
    srcSet: `${base}-160.webp 160w, ${base}-640.webp 640w, ${base}-1120.webp 1120w`,
    thumbnail: `${base}-160.webp`,
  };
}

export const mockCatalog: Catalog = [
  {
    slug,
    name: "Black embroidered co-ord set",
    category: "Women’s co-ords",
    priceInRupees: 2490,
    color,
    description:
      "A relaxed button-front top and straight-leg trousers, finished with contrasting floral embroidery.",
    photos: [
      photo(
        "front",
        "Front view",
        "Full-length front view of the black embroidered top and trousers",
      ),
      photo("side", "Side view", "Side view showing the relaxed fit of the top and trousers"),
      photo("back", "Back view", "Full-length back view of the black co-ord set"),
      photo(
        "embroidery",
        "Embroidery detail",
        "Close-up of the white floral embroidery and button front",
      ),
    ],
    sizes: [
      { label: "S", stock: 4 },
      { label: "M", stock: 0 },
      { label: "L", stock: 5 },
      { label: "XL", stock: 2 },
    ].map((size) => ({ ...size, id: `${slug}:${color}:${size.label}` })),
  },
];
