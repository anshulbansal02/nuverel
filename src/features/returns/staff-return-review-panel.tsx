import { useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../lib/ui/button";
import { Form, TextAreaField } from "../../lib/ui/form";
import { Inline, Stack } from "../../lib/ui/page";
import { RecordList, RecordListItem } from "../../lib/ui/record-list";
import { orderMessages } from "../orders/messages";
import {
  returnReceiptMessages,
  shopperReturnMessages,
  staffReturnMessages as messages,
} from "./messages";
import type { readStaffReturn } from "./return-review.server";
import { declineMessageLimit, returnReviewSchema, type ReturnReview } from "./return-review-schema";
import { saveStaffReturnReview } from "./staff-return-review";
import { StaffReturnPickup } from "./staff-return-pickup-panel";
import { StaffReturnReceiptForm } from "./staff-return-receipt-form";
import { StaffReturnRefund } from "./staff-return-refund-panel";

export function StaffReturnReview({
  reference,
  request,
  pickupAvailable,
  onlineRefundAvailable,
}: {
  reference: string;
  request: NonNullable<Awaited<ReturnType<typeof readStaffReturn>>>;
  pickupAvailable: boolean;
  onlineRefundAvailable: boolean;
}) {
  const { formatMessage: msg, formatDate, formatNumber } = useIntl();
  const router = useRouter();
  const [declining, setDeclining] = useState(false);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<
    Awaited<ReturnType<typeof saveStaffReturnReview>> | "invalid"
  >();
  const returnId = request.id;

  async function save(review: ReturnReview) {
    if (pending) return;
    setPending(true);
    setFeedback(undefined);
    try {
      const result = await saveStaffReturnReview({ data: review });
      setFeedback(result);
      if (result === "saved" || result === "changed") await router.invalidate();
    } catch {
      setFeedback("unavailable");
    } finally {
      setPending(false);
    }
  }

  function decline(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const details = returnReviewSchema.safeParse({
      decision: "decline",
      returnId,
      reference,
      message: new FormData(event.currentTarget).get("message"),
    });
    if (!details.success) {
      setFeedback("invalid");
      return;
    }
    void save(details.data);
  }

  return (
    <Stack>
      <RecordList>
        <RecordListItem
          title={msg(messages.title)}
          fields={[
            {
              label: msg(messages.status),
              value: msg(
                request.receivedAt === null
                  ? messages[request.status]
                  : returnReceiptMessages.checked,
              ),
            },
            {
              label: msg(messages.date),
              value: formatDate(new Date(request.requestedAt * 1000), {
                dateStyle: "medium",
                timeZone: "Asia/Kolkata",
              }),
            },
            {
              label: msg(shopperReturnMessages.reason),
              value: msg(shopperReturnMessages[request.reason]),
            },
            {
              label: msg(messages.shippingFee),
              value: formatNumber(request.shippingFeePaise / 100, {
                style: "currency",
                currency: "INR",
              }),
            },
            ...(request.note ? [{ label: msg(messages.shopperNote), value: request.note }] : []),
            ...(request.receivedAt !== null
              ? [
                  {
                    label: msg(returnReceiptMessages.date),
                    value: formatDate(new Date(request.receivedAt * 1000), {
                      dateStyle: "medium",
                      timeZone: "Asia/Kolkata",
                    }),
                  },
                ]
              : []),
            ...(request.declineMessage
              ? [{ label: msg(messages.declineMessage), value: request.declineMessage }]
              : []),
          ]}
        />
        {request.items.map((item) => (
          <RecordListItem
            key={item.id}
            title={item.name}
            fields={[
              { label: msg(orderMessages.colour), value: item.colour },
              { label: msg(orderMessages.size), value: item.size },
              { label: msg(orderMessages.quantity), value: formatNumber(item.quantity) },
              ...(item.receivedQuantity !== null && item.restockedQuantity !== null
                ? [
                    {
                      label: msg(returnReceiptMessages.received),
                      value: formatNumber(item.receivedQuantity),
                    },
                    {
                      label: msg(returnReceiptMessages.stockAdded),
                      value: formatNumber(item.restockedQuantity),
                    },
                  ]
                : []),
            ]}
          />
        ))}
      </RecordList>
      {request.status === "requested" ? (
        declining ? (
          <Form method="post" onSubmit={decline}>
            <TextAreaField
              name="message"
              label={msg(messages.declineMessage)}
              required
              rows={3}
              maxLength={declineMessageLimit}
            />
            <Inline>
              <Button type="submit" disabled={pending}>
                {msg(messages.decline)}
              </Button>
              <Button
                type="button"
                variant="quiet"
                disabled={pending}
                onClick={() => {
                  setDeclining(false);
                  setFeedback(undefined);
                }}
              >
                {msg(messages.back)}
              </Button>
            </Inline>
          </Form>
        ) : (
          <Inline>
            <Button
              type="button"
              disabled={pending}
              onClick={() => save({ decision: "approve", reference, returnId })}
            >
              {msg(messages.approve)}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setDeclining(true)}
            >
              {msg(messages.decline)}
            </Button>
          </Inline>
        )
      ) : null}
      <output>{pending ? msg(messages.saving) : feedback ? msg(messages[feedback]) : null}</output>
      {request.status === "approved" && (!request.closedAt || request.pickupWaybill) ? (
        <StaffReturnPickup
          returnId={returnId}
          reference={reference}
          status={request.pickupStatus}
          waybill={request.pickupWaybill}
          available={pickupAvailable && request.closedAt === null}
        />
      ) : null}
      {request.status === "approved" &&
      request.pickupStatus === "booked" &&
      request.closedAt === null ? (
        <StaffReturnReceiptForm reference={reference} request={request} />
      ) : null}
      {request.refundPreview || request.refundStatus ? (
        <StaffReturnRefund
          reference={reference}
          request={request}
          onlineAvailable={onlineRefundAvailable}
        />
      ) : null}
    </Stack>
  );
}
