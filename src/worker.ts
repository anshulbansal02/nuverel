import start from "@tanstack/react-start/server-entry";

import { catalogDatabase, runtimeConfig } from "./config/runtime.server";
import { releaseExpiredHolds } from "./features/checkout/prepaid-orders.server";
import { delhiveryStagingBooking } from "./features/shipping/delhivery.server";
import { bookEligibleShipments } from "./features/shipping/shipment-booking.server";

export default {
  fetch: start.fetch,
  async scheduled() {
    const db = catalogDatabase();
    if (!db) return;
    const booking = delhiveryStagingBooking(runtimeConfig.delhiveryStaging);
    await Promise.all([
      releaseExpiredHolds(db),
      booking && bookEligibleShipments(db, booking.carrier, booking.bookFrom),
    ]);
  },
};
