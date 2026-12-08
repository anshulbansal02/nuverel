import { defineMessages, useIntl } from "react-intl";

import { Link } from "../../lib/ui/link";
import { Page, PageTitle, Stack } from "../../lib/ui/page";
import { RecordList, RecordListItem } from "../../lib/ui/record-list";
import { Text } from "../../lib/ui/text";
import type { loadOrderDetails } from "./load-orders";
import { orderLabel, orderMessages } from "./messages";

const messages = {
  ...orderMessages,
  ...defineMessages({
    details: { id: "orders.details", defaultMessage: "Order details" },
    fulfillment: { id: "orders.fulfillment", defaultMessage: "Fulfillment" },
    unpaid: { id: "orders.fulfillment.unpaid", defaultMessage: "Waiting for payment" },
    ready: { id: "orders.fulfillment.ready", defaultMessage: "Awaiting fulfillment" },
    hold: { id: "orders.fulfillment.hold", defaultMessage: "On hold for payment review" },
    closed: { id: "orders.fulfillment.closed", defaultMessage: "Closed after payment expired" },
    delivery: { id: "orders.details.delivery", defaultMessage: "Delivery address" },
    recipient: { id: "orders.details.recipient", defaultMessage: "Recipient" },
    address: { id: "orders.details.address", defaultMessage: "Address" },
    phone: { id: "orders.details.phone", defaultMessage: "Phone" },
    shipping: { id: "orders.details.shipping", defaultMessage: "Shipping fee" },
    coupon: { id: "orders.details.coupon", defaultMessage: "Coupon" },
    discount: { id: "orders.details.discount", defaultMessage: "Discount" },
    size: { id: "orders.details.size", defaultMessage: "Size" },
    colour: { id: "orders.details.colour", defaultMessage: "Colour" },
    sku: { id: "orders.details.sku", defaultMessage: "SKU" },
    quantity: { id: "orders.details.quantity", defaultMessage: "Quantity" },
    unitPrice: { id: "orders.details.unitPrice", defaultMessage: "Unit price" },
    missing: { id: "orders.details.missing", defaultMessage: "Order not found." },
    unavailable: {
      id: "orders.details.unavailable",
      defaultMessage: "Couldn’t load this order. Reload to try again.",
    },
    loading: { id: "orders.details.loading", defaultMessage: "Loading order…" },
  }),
};

const fulfillmentLabels = {
  cod: messages.ready,
  pending: messages.unpaid,
  paid: messages.ready,
  expired: messages.closed,
  review: messages.hold,
};

export const orderDetailsTitle = messages.details;

type OrderResult = Awaited<ReturnType<typeof loadOrderDetails>> | { status: "loading" };

export function OrderDetailsPage({ result }: { result: OrderResult }) {
  const intl = useIntl();
  const msg = (key: keyof typeof messages) => intl.formatMessage(messages[key]);
  const money = (paise: number) =>
    intl.formatNumber(paise / 100, { style: "currency", currency: "INR" });

  return (
    <Page width="wide">
      <Stack>
        <PageTitle>{msg("details")}</PageTitle>
        <div>
          <Link to="/admin/orders" search={{}}>
            {msg("title")}
          </Link>
        </div>
        {result.status === "ready" ? (
          <RecordList>
            <RecordListItem
              title={intl.formatMessage(orderLabel, { reference: result.order.reference })}
              fields={[
                { label: msg("payment"), value: msg(result.order.payment) },
                {
                  label: msg("fulfillment"),
                  value: intl.formatMessage(fulfillmentLabels[result.order.payment]),
                },
                { label: msg("shipping"), value: money(result.order.shippingPaise) },
                ...(result.order.couponCode
                  ? [
                      { label: msg("coupon"), value: result.order.couponCode },
                      { label: msg("discount"), value: money(result.order.discountPaise) },
                    ]
                  : []),
                { label: msg("total"), value: money(result.order.totalPaise) },
              ]}
            />
            <RecordListItem
              title={msg("delivery")}
              fields={[
                { label: msg("recipient"), value: result.order.recipient },
                {
                  label: msg("address"),
                  value: (
                    <>
                      {result.order.address}
                      <br />
                      {result.order.city}, {result.order.region} {result.order.pin}
                    </>
                  ),
                },
                { label: msg("phone"), value: result.order.phone },
              ]}
            />
            {result.order.items.map((item) => (
              <RecordListItem
                key={item.sku}
                title={item.name}
                fields={[
                  { label: msg("sku"), value: item.sku },
                  { label: msg("colour"), value: item.colour },
                  { label: msg("size"), value: item.size },
                  { label: msg("quantity"), value: intl.formatNumber(item.quantity) },
                  { label: msg("unitPrice"), value: money(item.unitPricePaise) },
                ]}
              />
            ))}
          </RecordList>
        ) : result.status === "loading" ? (
          <output>{msg("loading")}</output>
        ) : (
          <Text>{msg(result.status)}</Text>
        )}
      </Stack>
    </Page>
  );
}

export function OrderDetailsPending() {
  return <OrderDetailsPage result={{ status: "loading" }} />;
}
