import start from "@tanstack/react-start/server-entry";

import { catalogDatabase } from "./features/catalog/catalog-environment.server";
import { reconcileExpiredHolds } from "./features/checkout/prepaid-orders.server";
import { razorpayTestProvider } from "./features/checkout/razorpay.server";

export default {
  fetch: start.fetch,
  async scheduled() {
    const db = catalogDatabase();
    const provider = razorpayTestProvider();
    if (db && provider) await reconcileExpiredHolds(db, provider);
  },
};
