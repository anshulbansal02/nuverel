import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { defineMessages, useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import { ConfirmationDialog } from "../../lib/ui/confirmation-dialog";
import { Link } from "../../lib/ui/link";
import { Page, PageTitle, Stack } from "../../lib/ui/page";
import { RecordList, RecordListItem } from "../../lib/ui/record-list";
import { Text } from "../../lib/ui/text";
import { StaffReturnReview } from "../returns/staff-return-review-panel";
import {
  checkOrderRefund,
  confirmShipmentCancellation,
  packOrder,
  type loadOrderDetails,
} from "./load-orders";
import { orderLabel, orderMessages } from "./messages";
import { invoiceLabels, StartPackingForm } from "./start-packing-form";

const messages = {
  ...orderMessages,
  ...defineMessages({
    details: { id: "orders.details", defaultMessage: "Order details" },
    unpaid: { id: "orders.fulfillment.unpaid", defaultMessage: "Waiting for payment" },
    ready: { id: "orders.fulfillment.ready", defaultMessage: "Awaiting fulfillment" },
    hold: { id: "orders.fulfillment.hold", defaultMessage: "On hold for payment review" },
    closed: { id: "orders.fulfillment.closed", defaultMessage: "Closed after payment expired" },
    refundClosed: { id: "orders.fulfillment.refunded", defaultMessage: "Closed after refund" },
    shipment: { id: "orders.shipment", defaultMessage: "Shipment booking" },
    booking: { id: "orders.shipment.booking", defaultMessage: "Booking in progress" },
    bookingQueued: { id: "orders.shipment.bookingQueued", defaultMessage: "Awaiting booking" },
    booked: { id: "orders.shipment.booked", defaultMessage: "Booked" },
    packOrder: { id: "orders.packing.action", defaultMessage: "Mark as packed" },
    cancellationRequested: {
      id: "orders.cancellation.review",
      defaultMessage:
        "Cancellation requested. Verify the shipment with the carrier before taking further action.",
    },
    confirmCancellation: {
      id: "orders.cancellation.confirm",
      defaultMessage: "Confirm cancellation",
    },
    closeCancelledOrder: {
      id: "orders.cancellation.close",
      defaultMessage: "Close order and restore stock",
    },
    confirmingCancellation: {
      id: "orders.cancellation.pending",
      defaultMessage: "Confirming cancellation…",
    },
    confirmCancellationTitle: {
      id: "orders.cancellation.confirmTitle",
      defaultMessage: "Close this order and restore stock?",
    },
    confirmCancellationHelp: {
      id: "orders.cancellation.confirmHelp",
      defaultMessage:
        "Confirm only after verifying the shipment has been cancelled or never booked, and the items are with the store.",
    },
    keepOpen: { id: "orders.cancellation.keep", defaultMessage: "Keep open" },
    cancellationChanged: {
      id: "orders.cancellation.changed",
      defaultMessage:
        "The carrier booking is still in progress or the order has changed. Refresh and check again.",
    },
    cancellationError: {
      id: "orders.cancellation.error",
      defaultMessage: "Couldn’t close the order. Try again.",
    },
    savingPacking: { id: "orders.packing.saving", defaultMessage: "Marking order as packed" },
    packingSaved: {
      id: "orders.packing.saved",
      defaultMessage: "Parcel added to Ready for pickup.",
    },
    packingChanged: {
      id: "orders.packing.changed",
      defaultMessage: "This order is no longer eligible for packing.",
    },
    packingError: {
      id: "orders.packing.error",
      defaultMessage: "Couldn’t update packing. Try again.",
    },
    shipmentReview: { id: "orders.shipment.review", defaultMessage: "Needs review" },
    shipmentIssue: { id: "orders.shipment.issue", defaultMessage: "Booking issue" },
    trackingNumber: { id: "orders.shipment.tracking", defaultMessage: "Tracking number" },
    missing_details: {
      id: "orders.shipment.missingDetails",
      defaultMessage: "Order details are incomplete.",
    },
    waybill_unavailable: {
      id: "orders.shipment.waybillUnavailable",
      defaultMessage: "No tracking number could be assigned. Check the carrier account.",
    },
    booking_unconfirmed: {
      id: "orders.shipment.bookingUnconfirmed",
      defaultMessage: "Check the carrier dashboard before creating another shipment.",
    },
    order_changed: {
      id: "orders.shipment.orderChanged",
      defaultMessage: "The order changed before booking. Check its payment and stock.",
    },
    refundCheck: { id: "orders.refund.check", defaultMessage: "Check refund status" },
    refundChecking: { id: "orders.refund.checking", defaultMessage: "Checking refund status" },
    refundUnconfirmed: {
      id: "orders.refund.unconfirmed",
      defaultMessage:
        "A full refund could not be confirmed. Check the payment in your payment dashboard.",
    },
    refundError: {
      id: "orders.refund.error",
      defaultMessage: "Couldn’t check the refund. Try again.",
    },
    delivery: { id: "orders.details.delivery", defaultMessage: "Delivery address" },
    recipient: { id: "orders.details.recipient", defaultMessage: "Recipient" },
    address: { id: "orders.details.address", defaultMessage: "Address" },
    phone: { id: "orders.details.phone", defaultMessage: "Phone" },
    shipping: { id: "orders.details.shipping", defaultMessage: "Shipping fee" },
    coupon: { id: "orders.details.coupon", defaultMessage: "Coupon" },
    discount: { id: "orders.details.discount", defaultMessage: "Discount" },
    sku: { id: "orders.details.sku", defaultMessage: "SKU" },
    hsn: { id: "orders.details.hsn", defaultMessage: "HSN code" },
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
  codCancelled: messages.cancelled,
  refundPending: messages.cancelled,
  refundReview: messages.cancelled,
  cod: messages.ready,
  pending: messages.unpaid,
  paid: messages.ready,
  expired: messages.closed,
  review: messages.hold,
  refunded: messages.refundClosed,
};

export const orderDetailsTitle = messages.details;

type OrderResult = Awaited<ReturnType<typeof loadOrderDetails>> | { status: "loading" };

function RefundCheck({ reference }: { reference: string }) {
  const intl = useIntl();
  const router = useRouter();
  const [feedback, setFeedback] = useState<"refundUnconfirmed" | "refundError" | "forbidden">();

  async function check() {
    setFeedback(undefined);
    try {
      const result = await checkOrderRefund({ data: reference });
      if (result === "refunded") await router.invalidate();
      else if (result === "unconfirmed") setFeedback("refundUnconfirmed");
      else setFeedback(result === "forbidden" ? "forbidden" : "refundError");
    } catch {
      setFeedback("refundError");
    }
  }

  return (
    <Stack>
      <div>
        <Button
          variant="outline"
          onClick={check}
          pendingAnnouncement={intl.formatMessage(messages.refundChecking)}
        >
          {intl.formatMessage(messages.refundCheck)}
        </Button>
      </div>
      <output>{feedback ? intl.formatMessage(messages[feedback]) : null}</output>
    </Stack>
  );
}

function PackingAction({ reference, canPack }: { reference: string; canPack: boolean }) {
  const intl = useIntl();
  const router = useRouter();
  const [feedback, setFeedback] = useState<
    "packingSaved" | "packingChanged" | "packingError" | "forbidden"
  >();

  async function markPacked() {
    setFeedback(undefined);
    try {
      const result = await packOrder({ data: reference });
      const feedbackMessages = {
        packed: "packingSaved",
        ineligible: "packingChanged",
        forbidden: "forbidden",
        error: "packingError",
      } as const;
      setFeedback(feedbackMessages[result]);
      if (result === "packed" || result === "ineligible") await router.invalidate();
    } catch {
      setFeedback("packingError");
    }
  }

  if (!canPack && !feedback) return null;
  return (
    <div>
      {canPack ? (
        <Button
          onClick={markPacked}
          pendingAnnouncement={intl.formatMessage(messages.savingPacking)}
        >
          {intl.formatMessage(messages.packOrder)}
        </Button>
      ) : null}
      <div>
        <output>{feedback ? intl.formatMessage(messages[feedback]) : null}</output>
      </div>
    </div>
  );
}

function ShipmentCancellation({ reference }: { reference: string }) {
  const { formatMessage: msg } = useIntl();
  const router = useRouter();
  const [feedback, setFeedback] = useState<
    "forbidden" | "cancellationChanged" | "cancellationError"
  >();

  async function confirm() {
    setFeedback(undefined);
    try {
      const result = await confirmShipmentCancellation({ data: reference });
      if (result === "cancelled") await router.invalidate();
      else
        setFeedback(
          result === "ineligible"
            ? "cancellationChanged"
            : result === "forbidden"
              ? "forbidden"
              : "cancellationError",
        );
    } catch {
      setFeedback("cancellationError");
    }
  }

  return (
    <Stack>
      <div>
        <ConfirmationDialog
          trigger={msg(messages.confirmCancellation)}
          title={msg(messages.confirmCancellationTitle)}
          description={msg(messages.confirmCancellationHelp)}
          dismiss={msg(messages.keepOpen)}
          confirm={msg(messages.closeCancelledOrder)}
          pendingAnnouncement={msg(messages.confirmingCancellation)}
          onConfirm={confirm}
        />
      </div>
      <output>{feedback ? msg(messages[feedback]) : null}</output>
    </Stack>
  );
}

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
          <>
            {result.order.canCheckRefund === 1 ? (
              <RefundCheck key={result.order.reference} reference={result.order.reference} />
            ) : null}
            <PackingAction
              key={`packing-${result.order.reference}`}
              reference={result.order.reference}
              canPack={result.order.shipmentState === "booked" && result.order.packing === "toPack"}
            />
            {result.order.cancellation === "review" && result.order.shipmentState !== "booking" ? (
              <ShipmentCancellation
                key={result.order.reference}
                reference={result.order.reference}
              />
            ) : null}
            <RecordList>
              <RecordListItem
                title={intl.formatMessage(orderLabel, { reference: result.order.reference })}
                fields={[
                  { label: msg("payment"), value: msg(result.order.payment) },
                  {
                    label: msg("fulfillment"),
                    value: result.order.cancellation
                      ? msg(
                          result.order.cancellation === "review"
                            ? "cancellationRequested"
                            : "cancelled",
                        )
                      : result.order.collectedAt
                        ? msg("shipped")
                        : result.order.packing
                          ? msg(result.order.packing)
                          : intl.formatMessage(fulfillmentLabels[result.order.payment]),
                  },
                  ...(result.order.shipmentState
                    ? [
                        {
                          label: msg("shipment"),
                          value: msg(
                            result.order.shipmentState === "review"
                              ? "shipmentReview"
                              : result.order.shipmentState,
                          ),
                        },
                      ]
                    : result.order.invoiceDate
                      ? [{ label: msg("shipment"), value: msg("bookingQueued") }]
                      : []),
                  ...(result.order.invoiceNumber && result.order.invoiceDate
                    ? [
                        {
                          label: intl.formatMessage(invoiceLabels.number),
                          value: result.order.invoiceNumber,
                        },
                        {
                          label: intl.formatMessage(invoiceLabels.date),
                          value: intl.formatDate(`${result.order.invoiceDate}T00:00:00Z`, {
                            dateStyle: "medium",
                            timeZone: "UTC",
                          }),
                        },
                      ]
                    : []),
                  ...(result.order.shipmentReview
                    ? [{ label: msg("shipmentIssue"), value: msg(result.order.shipmentReview) }]
                    : []),
                  ...(result.order.trackingNumber
                    ? [{ label: msg("trackingNumber"), value: result.order.trackingNumber }]
                    : []),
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
                    ...(item.hsnCode ? [{ label: msg("hsn"), value: item.hsnCode }] : []),
                    { label: msg("colour"), value: item.colour },
                    { label: msg("size"), value: item.size },
                    { label: msg("quantity"), value: intl.formatNumber(item.quantity) },
                    { label: msg("unitPrice"), value: money(item.unitPricePaise) },
                    ...(item.discountPaise
                      ? [{ label: msg("discount"), value: money(item.discountPaise) }]
                      : []),
                  ]}
                />
              ))}
            </RecordList>
            {result.returnRequest ? (
              <StaffReturnReview
                key={result.returnRequest.id}
                reference={result.order.reference}
                request={result.returnRequest}
                pickupAvailable={result.returnPickupAvailable}
                onlineRefundAvailable={result.onlineRefundAvailable}
              />
            ) : null}
            <StartPackingForm
              key={result.order.reference}
              reference={result.order.reference}
              available={result.order.canStartPacking === 1}
              invoiceNumber={result.order.invoiceNumber}
            />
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

export function OrderDetailsPending() {
  return <OrderDetailsPage result={{ status: "loading" }} />;
}
