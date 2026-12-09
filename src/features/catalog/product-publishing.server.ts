import type { Product, ProductColour, ProductPhoto } from "./catalog";
import { readDraftCategories } from "./product-draft.server";
import { productPhotoUrl, storefrontPhotoEndpoint } from "./product-photos";

type VariantRow = {
  productId: string;
  slug: string;
  name: string;
  categoryId: string;
  description: string;
  colourId: string;
  colour: string;
  price: number;
  variantId: string;
  size: string;
  stock: number;
};

type PhotoRow = { productId: string; id: string; alt: string; width: number };

export async function readPublishedProducts(db: D1Database) {
  const [variants, media] = await Promise.all([
    db
      .prepare(
        `SELECT p.id AS productId, p.slug, p.name, p.category_id AS categoryId, p.description,
                c.id AS colourId, c.label AS colour,
                COALESCE(c.price_override_paise, p.base_price_paise) AS price,
                v.id AS variantId, v.size_code AS size, v.stock_available AS stock
         FROM products p JOIN product_colors c ON c.product_id = p.id
         JOIN product_variants v ON v.color_id = c.id
         WHERE p.status = 'published' AND c.active = 1 AND v.active = 1
         ORDER BY p.name, p.id, c.sort_order, c.id, v.sort_order, v.id`,
      )
      .all<VariantRow>(),
    db
      .prepare(
        `SELECT m.product_id AS productId, m.id, m.alt_text AS alt, v.width
         FROM product_media m JOIN product_media_renditions v ON v.media_id = m.id
         JOIN products p ON p.id = m.product_id
         WHERE p.status = 'published'
         ORDER BY m.sort_order, m.id, v.width`,
      )
      .all<PhotoRow>(),
  ]);

  const galleries = new Map<string, Map<string, ProductPhoto>>();
  for (const { productId, id, alt, width } of media.results) {
    const gallery = galleries.get(productId) ?? new Map<string, ProductPhoto>();
    const src = productPhotoUrl(storefrontPhotoEndpoint, id, width);
    const photo = gallery.get(id) ?? { label: alt, alt, src, thumbnail: src, srcSet: "" };
    photo.srcSet = [photo.srcSet, `${src} ${width}w`].filter(Boolean).join(", ");
    gallery.set(id, photo);
    galleries.set(productId, gallery);
  }

  const products = new Map<string, Product>();
  const colours = new Map<string, ProductColour>();
  for (const row of variants.results) {
    let product = products.get(row.productId);
    let colour = colours.get(row.colourId);
    if (!colour) {
      colour = { id: row.colourId, label: row.colour, priceInRupees: row.price / 100, sizes: [] };
      if (product) {
        product.colours.push(colour);
      } else {
        const [cover, ...photos] = galleries.get(row.productId)?.values() ?? [];
        if (!cover) continue;
        const { slug, name, categoryId, description } = row;
        product = {
          slug,
          name,
          categoryId,
          description,
          colours: [colour],
          photos: [cover, ...photos],
        };
        products.set(row.productId, product);
      }
      colours.set(row.colourId, colour);
    }
    colour.sizes.push({ id: row.variantId, label: row.size, stock: row.stock });
  }
  return [...products.values()];
}

export async function publishDraft(db: D1Database, id: string) {
  const product = await db
    .prepare("SELECT category_id AS categoryId, slug, status FROM products WHERE id = ?")
    .bind(id)
    .first<{ categoryId: string; slug: string; status: string }>();
  if (product?.status === "published") return { status: "published", slug: product.slug } as const;
  if (product?.status !== "draft") return { status: "notDraft" } as const;

  const categories = await readDraftCategories();
  if (!categories) return { status: "unavailable" } as const;
  if (!categories.some(({ id }) => id === product.categoryId)) {
    return { status: "invalidCategory" } as const;
  }

  const slug = await db
    .prepare(
      `UPDATE products SET status = 'published'
       WHERE id = ? AND category_id = ? AND status IN ('draft', 'published')
         AND EXISTS (SELECT 1 FROM product_media m
           JOIN product_media_renditions mv ON mv.media_id = m.id WHERE m.product_id = products.id)
         AND EXISTS (SELECT 1 FROM product_colors c
           JOIN product_variants v ON v.color_id = c.id
           WHERE c.product_id = products.id AND c.active = 1 AND v.active = 1)
       RETURNING slug`,
    )
    .bind(id, product.categoryId)
    .first<string>("slug");
  return slug ? ({ status: "published", slug } as const) : ({ status: "incomplete" } as const);
}
