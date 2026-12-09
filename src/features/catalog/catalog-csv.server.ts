import { parse } from "csv-parse/browser/esm/sync";

import { catalogCsvColumns, catalogCsvLimits, requiredCatalogCsvColumns } from "./catalog-csv";
import {
  validateProductDraft,
  type ProductDraftInput,
  type ProductDraft,
} from "./product-draft-schema";

export type CsvIssueCode =
  | "tooLarge"
  | "tooManyRows"
  | "header"
  | "empty"
  | "malformed"
  | "invalid"
  | "duplicateSku"
  | "duplicateVariant"
  | "differentDetails"
  | "invalidCategory"
  | "skuConflict"
  | "variantConflict";

export type CsvIssue = { code: CsvIssueCode; row?: number; value?: string };
export type CsvProduct = { draft: ProductDraft; row: number };

export function parseCatalogCsv(csv: string): { products: CsvProduct[]; issues: CsvIssue[] } {
  const issues: CsvIssue[] = [];
  const products: CsvProduct[] = [];
  const failed = (code: CsvIssueCode, row?: number) => ({ products, issues: [{ code, row }] });

  if (new TextEncoder().encode(csv).length > catalogCsvLimits.bytes) return failed("tooLarge");
  if (!csv.trim()) return failed("empty");

  let records: string[][];
  try {
    records = parse(csv, {
      bom: true,
      trim: true,
      skip_empty_lines: true,
      to: catalogCsvLimits.rows + 2,
    });
  } catch {
    return failed("malformed");
  }

  const [header, ...rows] = records;
  if (!header) return failed("empty");
  const headerSet = new Set(header);
  if (
    header.length !== headerSet.size ||
    requiredCatalogCsvColumns.some((column) => !headerSet.has(column)) ||
    header.some((column) => !catalogCsvColumns.some((known) => known === column))
  ) {
    return failed("header");
  }
  if (rows.length === 0) return failed("empty");
  if (rows.length > catalogCsvLimits.rows) return failed("tooManyRows");

  const groups = new Map<string, { row: number; input: ProductDraftInput }>();
  const skuRows = new Set<string>();
  const positions = catalogCsvColumns.map((column) => header.indexOf(column));

  for (const [index, record] of rows.entries()) {
    const row = index + 2;
    const [
      slug = "",
      name = "",
      categoryId = "",
      price = "",
      description = "",
      color = "",
      size = "",
      sku = "",
      hsnCode = "",
    ] = positions.map((position) => record[position]?.trim());
    const skuKey = sku.toLowerCase();
    if (sku && skuRows.has(skuKey)) {
      issues.push({ row, code: "duplicateSku", value: sku });
    }
    skuRows.add(skuKey);

    const variant = { color, size, sku };
    const group = groups.get(slug);
    if (!group) {
      groups.set(slug, {
        row,
        input: { slug, name, categoryId, price, description, hsnCode, variants: [variant] },
      });
      continue;
    }

    const values = { name, categoryId, price, description, hsnCode };
    if (
      (Object.keys(values) as (keyof typeof values)[]).some(
        (field) => values[field] && values[field] !== group.input[field],
      )
    ) {
      issues.push({ row, code: "differentDetails", value: slug });
    }
    group.input.variants.push(variant);
  }

  for (const [slug, { row, input }] of groups) {
    const result = validateProductDraft(input);
    if (result.status === "valid") {
      products.push({ row, draft: result.draft });
    } else {
      issues.push({ row, code: result.status, value: slug || undefined });
    }
  }

  return { issues, products };
}
