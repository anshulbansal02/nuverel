import { mockCatalog } from "../src/features/catalog/mock-product.ts";

function sqlText(value: string) {
  return "'" + value.replaceAll("'", "''") + "'";
}

for (const product of mockCatalog.products) {
  const colour = product.colours[0];
  const columns = [
    product.slug,
    product.slug,
    product.name,
    product.description,
    product.categoryId,
  ].map(sqlText);
  console.log(
    `INSERT INTO products (id, slug, name, description, category_id, base_price_paise, status)
     VALUES (${columns.join(", ")}, ${colour.priceInRupees * 100}, 'published') ON CONFLICT(id) DO NOTHING;`,
  );

  const colorId = colour.id;
  console.log(
    `INSERT INTO product_colors (id, product_id, code, label)
     VALUES (${[colorId, product.slug, colour.label.toLowerCase(), colour.label].map(sqlText).join(", ")})
     ON CONFLICT(id) DO NOTHING;`,
  );

  for (const [index, size] of colour.sizes.entries()) {
    console.log(
      `INSERT INTO product_variants (id, color_id, sku, size_code, sort_order, stock_available)
       VALUES (${[size.id, colorId, size.id, size.label].map(sqlText).join(", ")}, ${index}, ${size.stock})
       ON CONFLICT(id) DO NOTHING;`,
    );
  }
}
