import { defineMessage, defineMessages } from "react-intl";

export const orderMessages = defineMessages({
  title: { id: "orders.title", defaultMessage: "Orders" },
  total: { id: "orders.total", defaultMessage: "Total" },
  payment: { id: "orders.payment", defaultMessage: "Payment" },
  cod: { id: "orders.cod", defaultMessage: "Cash on delivery · Due" },
  pending: { id: "orders.pending", defaultMessage: "Online · Pending" },
  paid: { id: "orders.paid", defaultMessage: "Online · Paid" },
  expired: { id: "orders.expired", defaultMessage: "Online · Expired" },
  review: { id: "orders.review", defaultMessage: "Online · Needs review" },
  refunded: { id: "orders.refunded", defaultMessage: "Online · Refunded" },
  forbidden: { id: "orders.forbidden", defaultMessage: "You need staff access to view orders." },
});

export const orderLabel = defineMessage<{ reference: string }>({
  id: "orders.reference",
  defaultMessage: "Order {reference}",
});
