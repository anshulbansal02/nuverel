import { defineMessage, defineMessages, useIntl } from "react-intl";

import { Link } from "../../lib/ui/link";
import { Navigation, Page, PageTitle, Stack } from "../../lib/ui/page";
import { RecordList, RecordListItem } from "../../lib/ui/record-list";
import { Text } from "../../lib/ui/text";
import type { loadOrders } from "./load-orders";

const messages = defineMessages({
  title: { id: "orders.title", defaultMessage: "Orders" },
  stock: { id: "orders.stock", defaultMessage: "Products & stock" },
  date: { id: "orders.date", defaultMessage: "Placed" },
  total: { id: "orders.total", defaultMessage: "Total" },
  payment: { id: "orders.payment", defaultMessage: "Payment" },
  cod: { id: "orders.cod", defaultMessage: "Cash on delivery · Due" },
  pending: { id: "orders.pending", defaultMessage: "Online · Pending" },
  paid: { id: "orders.paid", defaultMessage: "Online · Paid" },
  expired: { id: "orders.expired", defaultMessage: "Online · Expired" },
  review: { id: "orders.review", defaultMessage: "Online · Needs review" },
  empty: { id: "orders.empty", defaultMessage: "No orders yet." },
  emptyPage: { id: "orders.emptyPage", defaultMessage: "No older orders." },
  forbidden: { id: "orders.forbidden", defaultMessage: "You need staff access to view orders." },
  unavailable: {
    id: "orders.unavailable",
    defaultMessage: "Couldn’t load orders. Reload to try again.",
  },
  loading: { id: "orders.loading", defaultMessage: "Loading orders…" },
  pagination: { id: "orders.pagination", defaultMessage: "Order pages" },
  newest: { id: "orders.newest", defaultMessage: "Newest orders" },
  older: { id: "orders.older", defaultMessage: "Older orders" },
});

const orderLabel = defineMessage<{ reference: string }>({
  id: "orders.reference",
  defaultMessage: "Order {reference}",
});

export const ordersTitle = messages.title;

type OrdersResult = Awaited<ReturnType<typeof loadOrders>> | { status: "loading" };

export function OrdersPage({ result, before }: { result: OrdersResult; before?: string }) {
  const intl = useIntl();
  const msg = (key: keyof typeof messages) => intl.formatMessage(messages[key]);

  return (
    <Page width="wide">
      <Stack>
        <PageTitle>{msg("title")}</PageTitle>
        {result.status === "ready" ? (
          <>
            <div>
              <Link to="/admin/stock">{msg("stock")}</Link>
            </div>
            {result.orders.length ? (
              <RecordList>
                {result.orders.map(({ reference, createdAt, totalPaise, payment }) => {
                  const date = new Date(createdAt * 1000);
                  return (
                    <RecordListItem
                      key={reference}
                      title={intl.formatMessage(orderLabel, { reference })}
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
                      ]}
                    />
                  );
                })}
              </RecordList>
            ) : (
              <Text>{msg(before ? "emptyPage" : "empty")}</Text>
            )}
            {before || result.older ? (
              <Navigation label={msg("pagination")}>
                {before ? (
                  <Link to="/admin/orders" search={{}}>
                    {msg("newest")}
                  </Link>
                ) : null}
                {result.older ? (
                  <Link to="/admin/orders" search={{ before: result.older }}>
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
