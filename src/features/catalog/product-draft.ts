import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";

import { catalogDatabase } from "../../config/runtime.server";
import { canManageCatalog } from "./catalog-environment.server";
import { validateProductDraft, type ProductDraftInput } from "./product-draft-schema";
import { insertProductDraft, readDraftCategories } from "./product-draft.server";

export const loadProductDraftForm = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  if (!(await canManageCatalog())) {
    setResponseStatus(403);
    return { status: "forbidden" } as const;
  }
  if (!catalogDatabase()) return { status: "unavailable" } as const;
  const categories = await readDraftCategories();
  if (!categories?.length) return { status: "categoriesUnavailable" } as const;
  return { status: "ready", categories } as const;
});

export const createProductDraft = createServerFn({ method: "POST" })
  .validator((input: ProductDraftInput) => validateProductDraft(input))
  .handler(async ({ data }) => {
    if (!(await canManageCatalog())) {
      setResponseStatus(403);
      return { status: "forbidden" } as const;
    }
    const db = catalogDatabase();
    if (!db) return { status: "unavailable" } as const;
    if (data.status !== "valid") return data;

    const categories = await readDraftCategories();
    if (!categories?.length) return { status: "categoriesUnavailable" } as const;
    if (!categories.some(({ id }) => id === data.draft.categoryId)) {
      return { status: "invalidCategory" } as const;
    }
    return insertProductDraft(db, data.draft);
  });
