import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";

import { catalogDatabase } from "../../config/runtime.server";
import { readShippingPolicy } from "./delivery-quote.server";

export const loadShippingPolicy = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const db = catalogDatabase();
  if (!db) return null;
  try {
    return await readShippingPolicy(db);
  } catch {
    console.error("Shipping policy unavailable");
    return null;
  }
});
