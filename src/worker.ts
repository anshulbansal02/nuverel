import start from "@tanstack/react-start/server-entry";

import { catalogDatabase, runtimeConfig } from "./config/runtime.server";
import { releaseExpiredHolds } from "./features/checkout/prepaid-orders.server";
import { razorpayTestProvider } from "./features/checkout/razorpay.server";
import { processCancellationRefunds } from "./features/orders/cancellation-refunds.server";
import { processShipmentCancellations } from "./features/orders/order-cancellation.server";
import { processReturnRefunds } from "./features/returns/return-refund-processing.server";
import { delhiveryStagingBooking } from "./features/shipping/delhivery.server";
import { bookEligibleShipments } from "./features/shipping/shipment-booking.server";
import { refreshShipmentDelivery } from "./features/shipping/shipment-delivery.server";

export default {
  fetch: start.fetch,
  async scheduled() {
    const db = catalogDatabase();
    if (!db) return;
    const booking = delhiveryStagingBooking(runtimeConfig.delhiveryStaging);
    const payments = razorpayTestProvider();
    await Promise.all([
      releaseExpiredHolds(db),
      booking && bookEligibleShipments(db, booking.carrier, booking.bookFrom),
      booking && processShipmentCancellations(db, booking.carrier),
      booking && refreshShipmentDelivery(db, booking.deliveryTracking),
      payments && processCancellationRefunds(db, payments),
      payments && processReturnRefunds(db, payments),
    ]);
  },
};
