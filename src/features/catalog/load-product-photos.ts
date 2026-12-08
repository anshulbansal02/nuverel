import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { z } from "zod";

import { catalogDatabase, productMediaBucket } from "../../config/runtime.server";
import { canManageCatalog } from "./catalog-environment.server";
import { readDraftProducts, readProductPhotos } from "./product-photos.server";

export const loadProductPhotos = createServerFn({ method: "GET" })
  .validator(z.object({ product: z.string().max(128).optional() }))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    if (!(await canManageCatalog())) {
      setResponseStatus(403);
      return { status: "forbidden" } as const;
    }
    const db = catalogDatabase();
    if (!db || !productMediaBucket()) return { status: "unavailable" } as const;
    const drafts = await readDraftProducts(db);
    const selected = drafts.find(({ id }) => id === data.product);
    const photos = selected ? await readProductPhotos(db, selected.id) : [];
    return { status: "ready", drafts, selected, photos } as const;
  });
