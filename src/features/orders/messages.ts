import { defineMessage, defineMessages } from "react-intl";

export const orderMessages = defineMessages({
  title: { id: "orders.title", defaultMessage: "Orders" },
  size: { id: "orders.details.size", defaultMessage: "Size" },
  colour: { id: "orders.details.colour", defaultMessage: "Colour" },
  quantity: { id: "orders.details.quantity", defaultMessage: "Quantity" },
  total: { id: "orders.total", defaultMessage: "Total" },
  payment: { id: "orders.payment", defaultMessage: "Payment" },
  cod: { id: "orders.cod", defaultMessage: "Cash on delivery · Due" },
  codCancelled: {
    id: "orders.cod.cancelled",
    defaultMessage: "Cash on delivery · Nothing to collect",
  },
  pending: { id: "orders.pending", defaultMessage: "Online · Pending" },
  paid: { id: "orders.paid", defaultMessage: "Online · Paid" },
  expired: { id: "orders.expired", defaultMessage: "Online · Expired" },
  review: { id: "orders.review", defaultMessage: "Online · Needs review" },
  refunded: { id: "orders.refunded", defaultMessage: "Online · Refunded" },
  refundPending: { id: "orders.refund.pending", defaultMessage: "Online · Refund pending" },
  refundReview: { id: "orders.refund.review", defaultMessage: "Online · Refund needs review" },
  cancelled: { id: "orders.cancellation.cancelled", defaultMessage: "Cancelled" },
  cancellationReview: {
    id: "orders.cancellation.status",
    defaultMessage: "Cancellation requested",
  },
  fulfillment: { id: "orders.fulfillment", defaultMessage: "Fulfillment" },
  packing: { id: "orders.packing", defaultMessage: "Packing" },
  toPack: { id: "orders.packing.toPack", defaultMessage: "To pack" },
  readyForPickup: { id: "orders.packing.readyForPickup", defaultMessage: "Ready for pickup" },
  shipped: { id: "orders.shipment.shipped", defaultMessage: "Shipped" },
  forbidden: { id: "orders.forbidden", defaultMessage: "You need staff access to view orders." },
});

export const orderLabel = defineMessage<{ reference: string }>({
  id: "orders.reference",
  defaultMessage: "Order {reference}",
});
