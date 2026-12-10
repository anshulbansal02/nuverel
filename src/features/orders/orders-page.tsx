import { defineMessages, useIntl } from "react-intl";

import { Link } from "../../lib/ui/link";
import { Inline, Navigation, Page, PageTitle, Stack } from "../../lib/ui/page";
import { RecordList, RecordListItem } from "../../lib/ui/record-list";
import { Text } from "../../lib/ui/text";
import {
  returnPolicyMessages,
  returnReceiptMessages,
  returnRefundMessages,
  staffReturnMessages,
} from "../returns/messages";
import { sellerMessages } from "../seller/messages";
import type { loadOrders } from "./load-orders";
import { orderLabel, orderMessages } from "./messages";
import { orderQueues, type OrderQueue } from "./order-queue";
import { PickupScheduling } from "./pickup-scheduling";

const messages = {
  ...orderMessages,
  ...defineMessages({
    stock: { id: "orders.stock", defaultMessage: "Products & stock" },
    date: { id: "orders.date", defaultMessage: "Placed" },
    empty: { id: "orders.empty", defaultMessage: "No orders yet." },
    emptyPage: { id: "orders.emptyPage", defaultMessage: "No older orders." },
    emptyToPack: { id: "orders.emptyToPack", defaultMessage: "No orders to pack." },
    emptyReady: { id: "orders.emptyReady", defaultMessage: "No parcels ready for pickup." },
    emptyCancellationReview: {
      id: "orders.cancellation.emptyReview",
      defaultMessage: "No cancellations or refunds need attention.",
    },
    emptyReturnReview: staffReturnMessages.empty,
    reviewReturns: staffReturnMessages.queue,
    receiveReturns: returnReceiptMessages.queue,
    emptyReturnReceipt: returnReceiptMessages.empty,
    refundReturns: returnRefundMessages.queue,
    emptyReturnRefund: returnRefundMessages.empty,
    reviewCancellations: {
      id: "orders.cancellation.queue",
      defaultMessage: "Review cancellations",
    },
    queues: { id: "orders.queues", defaultMessage: "Order views" },
    allOrders: { id: "orders.allOrders", defaultMessage: "All orders" },
    unavailable: {
      id: "orders.unavailable",
      defaultMessage: "Couldn’t load orders. Reload to try again.",
    },
    loading: { id: "orders.loading", defaultMessage: "Loading orders…" },
    pagination: { id: "orders.pagination", defaultMessage: "Order pages" },
    newest: { id: "orders.newest", defaultMessage: "Newest orders" },
    older: { id: "orders.older", defaultMessage: "Older orders" },
  }),
};

export const ordersTitle = messages.title;

type OrdersResult = Awaited<ReturnType<typeof loadOrders>> | { status: "loading" };

export function OrdersPage({
  result,
  before,
  queue,
}: {
  result: OrdersResult;
  before?: string;
  queue?: OrderQueue;
}) {
  const intl = useIntl();
  const msg = (key: keyof typeof messages) => intl.formatMessage(messages[key]);
  const empty = {
    toPack: "emptyToPack",
    readyForPickup: "emptyReady",
    cancellationReview: "emptyCancellationReview",
    returnReview: "emptyReturnReview",
    returnReceipt: "emptyReturnReceipt",
    returnRefund: "emptyReturnRefund",
  } as const;
  const queueLabel = {
    toPack: "toPack",
    readyForPickup: "readyForPickup",
    cancellationReview: "reviewCancellations",
    returnReview: "reviewReturns",
    returnReceipt: "receiveReturns",
    returnRefund: "refundReturns",
  } as const;

  return (
    <Page width="wide">
      <Stack>
        <PageTitle>{msg("title")}</PageTitle>
        {result.status === "ready" ? (
          <>
            <Inline>
              <Link to="/admin/stock">{msg("stock")}</Link>
              <Link to="/admin/seller-settings">{intl.formatMessage(sellerMessages.settings)}</Link>
              <Link to="/admin/return-policy">
                {intl.formatMessage(returnPolicyMessages.title)}
              </Link>
            </Inline>
            <Navigation label={msg("queues")}>
              {[undefined, ...orderQueues].map((view) => (
                <Link
                  key={view ?? "all"}
                  to="/admin/orders"
                  variant="navigation"
                  search={{ queue: view }}
                  activeOptions={{ includeSearch: true, explicitUndefined: true }}
                >
                  {msg(view ? queueLabel[view] : "allOrders")}
                </Link>
              ))}
            </Navigation>
            {result.pickup ? (
              <PickupScheduling key={result.pickup.location} pickup={result.pickup} />
            ) : null}
            {result.orders.length ? (
              <RecordList>
                {result.orders.map(
                  ({
                    reference,
                    createdAt,
                    totalPaise,
                    payment,
                    packing,
                    collectedAt,
                    cancellation,
                  }) => {
                    const date = new Date(createdAt * 1000);
                    const fulfillment = collectedAt ? "shipped" : packing;
                    return (
                      <RecordListItem
                        key={reference}
                        title={
                          <Link
                            to="/admin/orders/$reference"
                            params={{ reference }}
                            preload={false}
                          >
                            {intl.formatMessage(orderLabel, { reference })}
                          </Link>
                        }
                        fields={[
                          {
                            label: msg("date"),
                            value: (
                              <time dateTime={date.toISOString()}>
                                {intl.formatDate(date, {
                                  dateStyle: "medium",
                                  timeZone: "Asia/Kolkata",
                                })}
                              </time>
                            ),
                          },
                          {
                            label: msg("total"),
                            value: intl.formatNumber(totalPaise / 100, {
                              style: "currency",
                              currency: "INR",
                            }),
                          },
                          {
                            label: msg("payment"),
                            value:
                              payment === "review" ? <strong>{msg(payment)}</strong> : msg(payment),
                          },
                          ...(fulfillment
                            ? [{ label: msg("packing"), value: msg(fulfillment) }]
                            : []),
                          ...(cancellation
                            ? [
                                {
                                  label: msg("fulfillment"),
                                  value: msg(
                                    cancellation === "review" ? "cancellationReview" : "cancelled",
                                  ),
                                },
                              ]
                            : []),
                        ]}
                      />
                    );
                  },
                )}
              </RecordList>
            ) : (
              <Text>{msg(before ? "emptyPage" : queue ? empty[queue] : "empty")}</Text>
            )}
            {before || result.older ? (
              <Navigation label={msg("pagination")}>
                {before ? (
                  <Link to="/admin/orders" search={{ queue }}>
                    {msg("newest")}
                  </Link>
                ) : null}
                {result.older ? (
                  <Link to="/admin/orders" search={{ before: result.older, queue }}>
                    {msg("older")}
                  </Link>
                ) : null}
              </Navigation>
            ) : null}
          </>
        ) : result.status === "loading" ? (
          <output>{msg("loading")}</output>
        ) : (
          <Text>{msg(result.status)}</Text>
        )}
      </Stack>
    </Page>
  );
}

export function OrdersPending() {
  return <OrdersPage result={{ status: "loading" }} />;
}
