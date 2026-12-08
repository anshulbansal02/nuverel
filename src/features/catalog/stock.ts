import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { z } from "zod";

import { catalogDatabase } from "../../config/runtime.server";
import { canManageCatalog } from "./catalog-environment.server";
import { readStock, updateStock } from "./stock.server";

export const loadStock = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  if (!(await canManageCatalog())) {
    setResponseStatus(403);
    return { status: "forbidden" } as const;
  }
  const db = catalogDatabase();
  if (!db) return { status: "unavailable" } as const;
  return { status: "ready", rows: await readStock(db) } as const;
});

export const saveStock = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1), quantity: z.int().min(0), version: z.int().min(0) }))
  .handler(async ({ data }) => {
    if (!(await canManageCatalog())) {
      setResponseStatus(403);
      return { status: "forbidden" } as const;
    }
    const db = catalogDatabase();
    if (!db) return { status: "unavailable" } as const;
    return updateStock(db, data);
  });
