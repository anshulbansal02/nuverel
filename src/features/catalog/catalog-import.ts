import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { z } from "zod";

import { catalogDatabase } from "../../config/runtime.server";
import { canManageCatalog } from "./catalog-environment.server";
import { catalogCsvLimits } from "./catalog-csv";
import { parseCatalogCsv } from "./catalog-csv.server";
import { planCatalogImport, saveCatalogImport } from "./catalog-import.server";
import { readDraftCategories } from "./product-draft.server";

export const runCatalogImport = createServerFn({ method: "POST" })
  .validator(
    z.object({
      csv: z.string().max(catalogCsvLimits.bytes),
      updateExisting: z.boolean(),
      previewToken: z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .optional(),
    }),
  )
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    if (!(await canManageCatalog())) {
      setResponseStatus(403);
      return { status: "forbidden" } as const;
    }
    const db = catalogDatabase();
    if (!db) return { status: "unavailable" } as const;

    const { csv, updateExisting, previewToken } = data;
    const parsed = parseCatalogCsv(csv);
    if (parsed.issues.length) return { status: "invalid", issues: parsed.issues } as const;
    const categories = await readDraftCategories();
    if (!categories?.length) return { status: "categoriesUnavailable" } as const;
    const plan = await planCatalogImport(db, parsed.products, categories, updateExisting, csv);
    if (plan.issues.length) return { status: "invalid", issues: plan.issues } as const;

    if (!previewToken) {
      return {
        status: "preview",
        items: plan.preview,
        token: plan.token,
        count: plan.writes.length,
      } as const;
    }
    if (previewToken !== plan.token || !plan.writes.length) return { status: "stale" } as const;

    try {
      await saveCatalogImport(db, plan.writes);
      return { status: "saved", count: plan.writes.length } as const;
    } catch (error) {
      if (error instanceof Error && error.message.includes("constraint failed")) {
        return { status: "stale" } as const;
      }
      throw error;
    }
  });
