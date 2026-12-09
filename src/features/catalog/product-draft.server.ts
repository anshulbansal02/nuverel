import { readCollections } from "./collection-content.server";
import type { ProductDraft } from "./product-draft-schema";

export async function readDraftCategories() {
  const sections = await readCollections("published");
  return sections?.flatMap(({ label: section, categories }) =>
    categories.map(({ id, label }) => ({ id, label, section })),
  );
}

export function prepareProductDraft(db: D1Database, draft: ProductDraft) {
  const id = crypto.randomUUID();
  const insertProduct = db.prepare(
    `INSERT INTO products (id, slug, name, description, category_id, base_price_paise, hsn_code)
     VALUES (?, ?, ?, ?, ?, ?, NULLIF(?, ''))`,
  );
  return [
    insertProduct.bind(
      id,
      draft.slug,
      draft.name,
      draft.description,
      draft.categoryId,
      draft.price,
      draft.hsnCode,
    ),
    ...prepareNewVariants(db, id, draft.variants),
  ];
}

export function prepareNewVariants(
  db: D1Database,
  productId: string,
  variants: ProductDraft["variants"],
  knownColors: ReadonlyMap<string, string> = new Map(),
) {
  const insertColor = db.prepare(
    `INSERT INTO product_colors (id, product_id, code, label, sort_order)
     VALUES (?2, ?1, ?3, ?4, (SELECT COALESCE(MAX(sort_order) + 1, 0)
       FROM product_colors WHERE product_id = ?1))`,
  );
  const insertVariant = db.prepare(
    `INSERT INTO product_variants (id, color_id, sku, size_code, sort_order)
     VALUES (?2, ?1, ?3, ?4, (SELECT COALESCE(MAX(sort_order) + 1, 0)
       FROM product_variants WHERE color_id = ?1))`,
  );
  const writes: D1PreparedStatement[] = [];
  const colors = new Map(knownColors);

  for (const { color, size, sku } of variants) {
    const code = color.toLowerCase();
    let colorId = colors.get(code);
    if (!colorId) {
      colorId = crypto.randomUUID();
      writes.push(insertColor.bind(productId, colorId, code, color));
      colors.set(code, colorId);
    }
    writes.push(insertVariant.bind(colorId, crypto.randomUUID(), sku, size));
  }
  return writes;
}

export async function insertProductDraft(db: D1Database, draft: ProductDraft) {
  try {
    await db.batch(prepareProductDraft(db, draft));
    return { status: "saved" } as const;
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("UNIQUE constraint failed: products.slug")
    ) {
      return { status: "slugInUse" } as const;
    }
    if (
      error instanceof Error &&
      error.message.includes("UNIQUE constraint failed: product_variants.sku")
    ) {
      return { status: "skuInUse" } as const;
    }
    throw error;
  }
}
