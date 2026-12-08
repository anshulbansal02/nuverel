import start from "@tanstack/react-start/server-entry";

import { catalogDatabase } from "./config/runtime.server";
import { releaseExpiredHolds } from "./features/checkout/prepaid-orders.server";

export default {
  fetch: start.fetch,
  async scheduled() {
    const db = catalogDatabase();
    if (db) await releaseExpiredHolds(db);
  },
};
