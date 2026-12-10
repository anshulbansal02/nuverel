import { useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../lib/ui/button";
import { ExternalLink, Link } from "../../lib/ui/link";
import { Inline, Page, PageTitle, Stack } from "../../lib/ui/page";
import { RecordList, RecordListItem } from "../../lib/ui/record-list";
import { Text } from "../../lib/ui/text";
import { savePasskey, sendAuthRequest } from "./browser-auth";
import { CancelOrder } from "./cancel-order";
import type { GuestOrdersData } from "./load-guest-orders";
import { guestOrderMessages as messages } from "./messages";
import { RequestOrderReturn } from "./request-order-return";
import { GuestOrderSignIn } from "./sign-in";

type Order = Extract<GuestOrdersData, { status: "list" }>["orders"][number];

function useOrderFormat() {
  const intl = useIntl();
  const msg = (key: keyof typeof messages) => intl.formatMessage(messages[key]);
  const money = (amount: number) =>
    intl.formatNumber(amount / 100, { style: "currency", currency: "INR" });
  const fields = (order: Order) => [
    {
      label: msg("date"),
      value: intl.formatDate(new Date(`${order.date.replace(" ", "T")}Z`), {
        dateStyle: "medium",
        timeZone: "Asia/Kolkata",
      }),
    },
    {
      label: msg("status"),
      value: msg(
        order.cancellation === "review"
          ? "cancellationReview"
          : (order.cancellation ??
              (order.closed
                ? "closed"
                : order.delivered
                  ? "delivered"
                  : order.collected
                    ? "shipped"
                    : order.packed
                      ? "packed"
                      : "preparing")),
      ),
    },
    ...(order.refund ? [{ label: msg("refund"), value: msg(order.refund) }] : []),
    { label: msg("total"), value: money(order.total) },
  ];
  return { msg, money, fields };
}

function ManageSession({ canSavePasskey }: { canSavePasskey: boolean }) {
  const { msg } = useOrderFormat();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<keyof typeof messages>();

  async function perform(action: "save" | "signOut") {
    setPending(true);
    setFeedback(undefined);
    try {
      if (action === "signOut") {
        const response = await sendAuthRequest("sign-out");
        if (!response.ok) throw new Error();
        await response.json();
        window.location.replace("/my-orders");
      } else {
        if (!(await savePasskey())) throw new Error();
        setFeedback("passkeySaved");
      }
    } catch {
      setFeedback(action === "save" ? "passkeyFailed" : "signOutFailed");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Inline>
        {canSavePasskey && feedback !== "passkeySaved" ? (
          <Button variant="outline" disabled={pending} onClick={() => perform("save")}>
            {msg("savePasskey")}
          </Button>
        ) : null}
        <Button variant="quiet" disabled={pending} onClick={() => perform("signOut")}>
          {msg("signOut")}
        </Button>
      </Inline>
      {feedback ? <output aria-live="polite">{msg(feedback)}</output> : null}
    </>
  );
}

function OrderList({ data }: { data: Extract<GuestOrdersData, { status: "list" }> }) {
  const { msg, fields } = useOrderFormat();
  return (
    <>
      {data.orders.length ? (
        <RecordList>
          {data.orders.map((order) => (
            <RecordListItem
              key={order.reference}
              title={
                <Link to="/my-orders" preload={false} search={{ order: order.reference }}>
                  {order.reference}
                </Link>
              }
              fields={fields(order)}
            />
          ))}
        </RecordList>
      ) : (
        <Text>{msg("empty")}</Text>
      )}
      {data.page > 1 || data.hasMore ? (
        <Inline>
          {data.page > 1 ? (
            <Link to="/my-orders" search={{ page: data.page - 1 }}>
              {msg("previous")}
            </Link>
          ) : null}
          {data.hasMore ? (
            <Link to="/my-orders" search={{ page: data.page + 1 }}>
              {msg("next")}
            </Link>
          ) : null}
        </Inline>
      ) : null}
      <ManageSession canSavePasskey={data.canSavePasskey} />
    </>
  );
}

function OrderDetail({
  order,
  returnRequest,
}: {
  order: Extract<GuestOrdersData, { status: "detail" }>["order"];
  returnRequest: Extract<GuestOrdersData, { status: "detail" }>["returnRequest"];
}) {
  const { msg, money, fields } = useOrderFormat();
  return (
    <>
      <Link to="/my-orders" search={{}}>
        {msg("title")}
      </Link>
      {order ? (
        <>
          <div aria-live="polite">
            <RecordList>
              <RecordListItem title={order.reference} fields={fields(order)} />
            </RecordList>
          </div>
          {!order.cancellation && !order.closed && (order.canCancel || order.packingStarted) ? (
            <CancelOrder
              key={order.reference}
              reference={order.reference}
              prepaid={Boolean(order.prepaid)}
              canCancel={Boolean(order.canCancel)}
              packingStarted={Boolean(order.packingStarted)}
            />
          ) : null}
          {order.tracking ? (
            <Stack>
              <Text variant="detail">
                {msg("tracking")} {order.tracking}
              </Text>
              <ExternalLink href="https://www.delhivery.com/tracking" rel="noreferrer">
                {msg("track")}
              </ExternalLink>
            </Stack>
          ) : null}
          {order.items.length ? (
            <RecordList>
              {order.items.map((item) => (
                <RecordListItem
                  key={item.id}
                  title={item.name}
                  fields={[
                    { label: msg("quantity"), value: item.quantity },
                    { label: msg("total"), value: money(item.total) },
                  ]}
                />
              ))}
            </RecordList>
          ) : null}
          {returnRequest ? (
            <RequestOrderReturn
              key={order.reference}
              offer={returnRequest}
              reference={order.reference}
              items={order.items}
            />
          ) : null}
        </>
      ) : (
        <Text>{msg("missing")}</Text>
      )}
    </>
  );
}

export function GuestOrdersPage({ data, claim }: { data: GuestOrdersData; claim?: string }) {
  const { msg } = useOrderFormat();
  return (
    <Page>
      <Stack>
        <PageTitle>{msg(claim && data.status === "signIn" ? "saveOrder" : "title")}</PageTitle>
        {data.status === "signIn" ? <GuestOrderSignIn key={claim} reference={claim} /> : null}
        {data.status === "list" ? <OrderList data={data} /> : null}
        {data.status === "detail" ? (
          <OrderDetail order={data.order} returnRequest={data.returnRequest} />
        ) : null}
        {data.status === "unavailable" ? <Text>{msg("unavailable")}</Text> : null}
      </Stack>
    </Page>
  );
}
