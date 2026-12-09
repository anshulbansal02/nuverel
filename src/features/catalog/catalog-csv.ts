export const requiredCatalogCsvColumns = [
  "slug",
  "name",
  "category_id",
  "price_inr",
  "description",
  "colour",
  "size",
  "sku",
] as const;

export const catalogCsvColumns = [...requiredCatalogCsvColumns, "hsn_code"] as const;

export const catalogCsvLimits = { bytes: 256 * 1024, rows: 100 };

export const catalogCsvTemplate = catalogCsvColumns.join(",") + "\r\n";
