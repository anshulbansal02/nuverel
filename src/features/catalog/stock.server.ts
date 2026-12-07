import { catalogDatabase } from "./catalog-environment.server";

export type StockRow = {
  id: string;
  sku: string;
  product: string;
  color: string;
  size: string;
  quantity: number;
  version: number;
};

export async function readAvailability() {
  const db = catalogDatabase();
  if (!db) return null;

  const { results } = await db
    .prepare(
      `SELECT v.id, v.stock_available AS quantity
       FROM product_variants AS v
       JOIN product_colors AS c ON c.id = v.color_id
       JOIN products AS p ON p.id = c.product_id
       WHERE p.status = 'published' AND c.active = 1 AND v.active = 1`,
    )
    .all<{ id: string; quantity: number }>();
  return Object.fromEntries(results.map(({ id, quantity }) => [id, quantity]));
}

export async function readStock(db: D1Database) {
  const { results } = await db
    .prepare(
      `SELECT v.id, v.sku, p.name AS product, c.label AS color, v.size_code AS size,
              v.stock_available AS quantity, v.stock_version AS version
       FROM product_variants AS v
       JOIN product_colors AS c ON c.id = v.color_id
       JOIN products AS p ON p.id = c.product_id
       ORDER BY p.name, c.sort_order, v.sort_order, v.id`,
    )
    .all<StockRow>();
  return results;
}

export async function updateStock(
  db: D1Database,
  { id, quantity, version }: Pick<StockRow, "id" | "quantity" | "version">,
) {
  const [update, current] = await db.batch<Pick<StockRow, "quantity" | "version">>([
    db
      .prepare(
        `UPDATE product_variants
         SET stock_available = ?, stock_version = stock_version + 1
         WHERE id = ? AND stock_version = ?`,
      )
      .bind(quantity, id, version),
    db
      .prepare(
        `SELECT stock_available AS quantity, stock_version AS version
         FROM product_variants WHERE id = ?`,
      )
      .bind(id),
  ]);

  const stock = current?.results[0];
  if (!stock) return { status: "missing" } as const;
  return { status: update?.meta.changes === 1 ? "saved" : "conflict", ...stock } as const;
}
