import type { CsvIssue, CsvProduct } from "./catalog-csv.server";
import type { ProductDraft } from "./product-draft-schema";
import {
  prepareNewVariants,
  prepareProductDraft,
  readDraftCategories,
} from "./product-draft.server";

type Categories = NonNullable<Awaited<ReturnType<typeof readDraftCategories>>>;
type ProductRow = Pick<
  ProductDraft,
  "name" | "slug" | "description" | "price" | "categoryId" | "hsnCode"
> & {
  id: string;
  status: "draft" | "published" | "archived";
};
type OptionRow = {
  slug: string;
  colorId: string;
  code: string;
  size: string | null;
  sku: string | null;
};

type ImportAction = "create" | "update" | "skip" | "unchanged";
type ChangeField = "name" | "categoryId" | "price" | "description" | "hsnCode";
export type ImportPreviewItem = {
  slug: string;
  name: string;
  action: ImportAction;
  status: ProductRow["status"];
  changes: { field: ChangeField; before: string | number | null; after: string | number }[];
  addedVariants: ProductDraft["variants"];
};

type ImportWrite =
  | { action: "create"; draft: ProductDraft }
  | {
      action: "update";
      draft: ProductDraft;
      existing: ProductRow;
      colors: ReadonlyMap<string, string>;
      addedVariants: ProductDraft["variants"];
    };

function optionKey(slug: string, color: string, size: string) {
  return JSON.stringify([slug, color.toLowerCase(), size.toUpperCase()]);
}

export async function planCatalogImport(
  db: D1Database,
  products: CsvProduct[],
  categories: Categories,
  updateExisting: boolean,
  csv: string,
) {
  const issues: CsvIssue[] = [];
  const preview: ImportPreviewItem[] = [];
  const writes: ImportWrite[] = [];
  const slugs = JSON.stringify(products.map(({ draft }) => draft.slug));
  const skus = JSON.stringify(
    products.flatMap(({ draft }) => draft.variants.map(({ sku }) => sku)),
  );
  const [catalog, options] = await db.batch<ProductRow | OptionRow>([
    db
      .prepare(
        `SELECT id, slug, name, description, category_id AS categoryId,
              base_price_paise AS price, COALESCE(hsn_code, '') AS hsnCode, status
       FROM products WHERE slug IN (SELECT value FROM json_each(?))
       ORDER BY slug`,
      )
      .bind(slugs),
    db
      .prepare(
        `SELECT p.slug, c.id AS colorId, c.code, v.size_code AS size, v.sku
       FROM product_colors c
       JOIN products p ON p.id = c.product_id
       LEFT JOIN product_variants v ON v.color_id = c.id
       WHERE p.slug IN (SELECT value FROM json_each(?))
          OR v.sku IN (SELECT value FROM json_each(?))
       ORDER BY p.slug, c.id, v.id`,
      )
      .bind(slugs, skus),
  ]);
  if (!catalog || !options) throw new Error("Catalog lookup failed");

  // D1's batch result type is shared by statements with different projections.
  const productRows = catalog.results as ProductRow[];
  const optionRows = options.results as OptionRow[];
  const bySlug = new Map(productRows.map((row) => [row.slug, row]));
  const bySku = new Map<string, OptionRow>();
  const byOption = new Map<string, OptionRow>();
  const colorsBySlug = new Map<string, Map<string, string>>();
  const categoryById = new Map(
    categories.map(({ id, label, section }) => [id, `${section} · ${label}`]),
  );

  for (const option of optionRows) {
    const { slug, sku, size, code, colorId } = option;
    const colors = colorsBySlug.get(slug) ?? new Map<string, string>();
    colors.set(code.toLowerCase(), colorId);
    colorsBySlug.set(slug, colors);
    if (sku && size) {
      bySku.set(sku.toLowerCase(), option);
      byOption.set(optionKey(slug, code, size), option);
    }
  }

  for (const { draft: incoming, row } of products) {
    const existing = bySlug.get(incoming.slug);
    const draft = { ...incoming, hsnCode: incoming.hsnCode || existing?.hsnCode || "" };
    const item: ImportPreviewItem = {
      slug: draft.slug,
      name: existing?.name ?? draft.name,
      action: "skip",
      status: existing?.status ?? "draft",
      changes: [],
      addedVariants: [],
    };
    preview.push(item);
    if (existing && !updateExisting) continue;

    const category = categoryById.get(draft.categoryId);
    if (!category) issues.push({ code: "invalidCategory", row, value: draft.categoryId });

    for (const variant of draft.variants) {
      const { sku, color, size } = variant;
      const matchingSku = bySku.get(sku.toLowerCase());
      const key = optionKey(draft.slug, color, size);
      if (matchingSku) {
        if (optionKey(matchingSku.slug, matchingSku.code, matchingSku.size ?? "") !== key) {
          issues.push({ code: "skuConflict", row, value: sku });
        }
      } else if (byOption.has(key)) {
        issues.push({ code: "variantConflict", row, value: sku });
      } else {
        item.addedVariants.push(variant);
      }
    }

    const fields = ["name", "categoryId", "price", "description", "hsnCode"] as const;
    for (const field of fields) {
      if (field === "hsnCode" && !draft.hsnCode) continue;
      if (existing?.[field] !== draft[field]) {
        const before = existing?.[field] ?? null;
        item.changes.push({
          field,
          before:
            field === "categoryId" && typeof before === "string"
              ? (categoryById.get(before) ?? before)
              : before,
          after: field === "categoryId" ? (category ?? draft.categoryId) : draft[field],
        });
      }
    }

    if (!existing) {
      item.action = "create";
      writes.push({ action: "create", draft });
    } else if (item.changes.length || item.addedVariants.length) {
      item.action = "update";
      writes.push({
        action: "update",
        draft,
        existing,
        colors: colorsBySlug.get(draft.slug) ?? new Map(),
        addedVariants: item.addedVariants,
      });
    } else {
      item.action = "unchanged";
    }
  }

  const snapshot = JSON.stringify([csv, updateExisting, productRows, optionRows, preview]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(snapshot));
  const token = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return { preview, issues, token, writes };
}

export async function saveCatalogImport(db: D1Database, writes: ImportWrite[]) {
  const updateProduct = db.prepare(
    `UPDATE products SET
       name = CASE WHEN (name, description, category_id, base_price_paise, status, COALESCE(hsn_code, '')) =
         (?6, ?7, ?8, ?9, ?10, ?11) THEN ?1 ELSE NULL END,
       description = ?2, category_id = ?3, base_price_paise = ?4, hsn_code = NULLIF(?5, '')
     WHERE id = ?12`,
  );

  await db.batch(
    writes.flatMap((write) => {
      const { draft } = write;
      if (write.action === "create") return prepareProductDraft(db, draft);
      const { existing, colors, addedVariants } = write;
      // A stale edit fails the NOT NULL constraint and rolls back the batch.
      return [
        updateProduct.bind(
          draft.name,
          draft.description,
          draft.categoryId,
          draft.price,
          draft.hsnCode,
          existing.name,
          existing.description,
          existing.categoryId,
          existing.price,
          existing.status,
          existing.hsnCode,
          existing.id,
        ),
        ...prepareNewVariants(db, existing.id, addedVariants, colors),
      ];
    }),
  );
}
