import { isLocalCatalog } from "./catalog-environment.server";
import { readCollections } from "./collection-content.server";
import { mockCatalog } from "./mock-product";
import type { ProductDraft } from "./product-draft-schema";

export async function readDraftCategories() {
  const sections = isLocalCatalog() ? mockCatalog.sections : await readCollections("published");
  return sections?.flatMap(({ label: section, categories }) =>
    categories.map(({ id, label }) => ({ id, label, section })),
  );
}

export async function insertProductDraft(db: D1Database, draft: ProductDraft) {
  const id = crypto.randomUUID();
  const insertProduct = db.prepare(
    `INSERT INTO products (id, slug, name, description, category_id, base_price_paise)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const insertColor = db.prepare(
    `INSERT INTO product_colors (id, product_id, code, label, sort_order)
     VALUES (?, ?, ?, ?, ?)`,
  );
  const insertVariant = db.prepare(
    `INSERT INTO product_variants (id, color_id, sku, size_code, sort_order)
     VALUES (?, ?, ?, ?, ?)`,
  );
  const writes = [
    insertProduct.bind(
      id,
      draft.slug,
      draft.name,
      draft.description,
      draft.categoryId,
      draft.price,
    ),
  ];
  const colors = new Map<string, string>();

  for (const [position, { color, size, sku }] of draft.variants.entries()) {
    const code = color.toLowerCase();
    let colorId = colors.get(code);
    if (!colorId) {
      colorId = crypto.randomUUID();
      writes.push(insertColor.bind(colorId, id, code, color, colors.size));
      colors.set(code, colorId);
    }
    writes.push(insertVariant.bind(crypto.randomUUID(), colorId, sku, size, position));
  }

  try {
    await db.batch(writes);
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
