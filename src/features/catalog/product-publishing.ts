import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { z } from "zod";

import { catalogDatabase, productMediaBucket } from "../../config/runtime.server";
import { canAccessStaff } from "../../lib/staff-access.server";
import { publishDraft, readPublishedProducts } from "./product-publishing.server";

export const loadPublishedCatalog = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const db = catalogDatabase();
  if (import.meta.env.DEV && !db) {
    const { mockCatalog } = await import("./mock-product");
    return mockCatalog.products;
  }
  if (!db) return [];
  return productMediaBucket() ? readPublishedProducts(db) : [];
});

export const publishProductDraft = createServerFn({ method: "POST" })
  .validator(z.object({ productId: z.string().min(1).max(128) }))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    if (!(await canAccessStaff())) {
      setResponseStatus(403);
      return { status: "forbidden" } as const;
    }
    const db = catalogDatabase();
    if (!db || !productMediaBucket()) return { status: "unavailable" } as const;
    return publishDraft(db, data.productId);
  });
