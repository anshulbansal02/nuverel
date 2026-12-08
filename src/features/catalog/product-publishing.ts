import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { z } from "zod";

import { canManageCatalog, catalogDatabase } from "./catalog-environment.server";
import { productMediaBucket } from "./product-photos.server";
import { publishDraft, readPublishedProducts } from "./product-publishing.server";

export const loadPublishedCatalog = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const db = catalogDatabase();
  if (!db) return null;
  return productMediaBucket() ? readPublishedProducts(db) : [];
});

export const publishProductDraft = createServerFn({ method: "POST" })
  .validator(z.object({ productId: z.string().min(1).max(128) }))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    if (!(await canManageCatalog())) {
      setResponseStatus(403);
      return { status: "forbidden" } as const;
    }
    const db = catalogDatabase();
    if (!db || !productMediaBucket()) return { status: "unavailable" } as const;
    return publishDraft(db, data.productId);
  });
