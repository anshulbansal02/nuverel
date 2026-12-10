import { useRouter } from "@tanstack/react-router";
import { useId, useRef, useState, type FormEvent } from "react";
import { defineMessage, useIntl } from "react-intl";
import { Button } from "../../lib/ui/button";
import { Form, FormSection, NumberField, SelectField, TextAreaField } from "../../lib/ui/form";
import { Stack, Inline } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import {
  returnTrackingNumberMessage,
  shopperRefundAmountMessage,
  shopperReturnMessages as messages,
} from "../returns/messages";
import {
  paysReverseShipping,
  returnNoteLimit,
  returnReasons,
  returnRequestSchema,
  type ReturnReason,
} from "../returns/return-request-schema";
import { requestGuestReturn, type GuestOrdersData } from "./load-guest-orders";

type Detail = Extract<GuestOrdersData, { status: "detail" }>;
type ReturnOffer = NonNullable<Detail["returnRequest"]>;
type Item = NonNullable<Detail["order"]>["items"][number];

const itemQuantity = defineMessage<{ name: string; colour: string; size: string }>({
  id: "returns.request.itemQuantity",
  defaultMessage: "{name} · {colour} · {size}",
});
const deadline = defineMessage<{ date: string }>({
  id: "returns.request.deadline",
  defaultMessage: "Request a return by {date}.",
});
const shippingFee = defineMessage<{ amount: string }>({
  id: "returns.request.shippingFee",
  defaultMessage: "Reverse shipping fee: {amount}, deducted from your refund.",
});

export function RequestOrderReturn({
  offer,
  reference,
  items,
}: {
  offer: ReturnOffer;
  reference: string;
  items: Item[];
}) {
  const intl = useIntl();
  const router = useRouter();
  const formId = useId();
  const submissionKey = useRef("");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReturnReason | null>(null);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<
    "requested" | "reviewed" | "invalid" | "policyChanged" | "ineligible" | "unavailable" | "wait"
  >();
  const msg = (key: keyof typeof messages) => intl.formatMessage(messages[key]);
  const fee =
    offer.status === "requested" || offer.status === "approved"
      ? offer.shippingFeePaise
      : offer.status === "eligible" && reason && paysReverseShipping(reason)
        ? offer.shippingFeePaise
        : 0;
  const feeLabel = fee
    ? intl.formatMessage(shippingFee, {
        amount: intl.formatNumber(fee / 100, { style: "currency", currency: "INR" }),
      })
    : msg("freeShipping");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || offer.status !== "eligible") return;
    const form = new FormData(event.currentTarget);
    submissionKey.current ||= crypto.randomUUID();
    const input = returnRequestSchema.safeParse({
      reference,
      submissionKey: submissionKey.current,
      policyVersion: offer.policyVersion,
      reason,
      note: form.get("note"),
      items: items
        .map(({ id }) => ({ id, quantity: Number(form.get(`quantity-${id}`)) }))
        .filter(({ quantity }) => quantity !== 0),
    });
    if (!input.success) {
      setFeedback("invalid");
      return;
    }
    setPending(true);
    setFeedback(undefined);
    try {
      const result = await requestGuestReturn({ data: input.data });
      setFeedback(result === "alreadyRequested" ? "requested" : result);
      if (result === "reviewed") submissionKey.current = "";
      if (result !== "unavailable" && result !== "wait") await router.invalidate();
    } catch {
      setFeedback("unavailable");
    } finally {
      setPending(false);
    }
  }

  if (offer.status === "requested" || offer.status === "approved")
    return (
      <Stack>
        <output>
          {msg(
            offer.refundStatus ??
              (offer.received
                ? "receiptRecorded"
                : offer.pickupWaybill
                  ? "pickupBooked"
                  : offer.status),
          )}
        </output>
        {offer.refundStatus === "refunded" && offer.refundAmountPaise !== null ? (
          <Text>
            {intl.formatMessage(shopperRefundAmountMessage, {
              amount: intl.formatNumber(offer.refundAmountPaise / 100, {
                style: "currency",
                currency: "INR",
              }),
            })}
          </Text>
        ) : null}
        {offer.pickupWaybill ? (
          <Text>
            {intl.formatMessage(returnTrackingNumberMessage, { number: offer.pickupWaybill })}
          </Text>
        ) : null}
        <Text>{feeLabel}</Text>
      </Stack>
    );
  const decline = offer.declineMessage ? (
    <Stack>
      <Text variant="strong">{msg("declined")}</Text>
      <Text>{offer.declineMessage}</Text>
    </Stack>
  ) : null;
  if (offer.status === "expired")
    return (
      <Stack>
        {decline}
        <Text>{msg("expired")}</Text>
      </Stack>
    );
  if (offer.status !== "eligible" || !items.length) return null;
  return (
    <Stack>
      {decline}
      <Text>
        {intl.formatMessage(deadline, {
          date: intl.formatDate(new Date(offer.deadline * 1000), {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "Asia/Kolkata",
          }),
        })}
      </Text>
      <Inline>
        <Button
          type="button"
          variant="outline"
          aria-expanded={open}
          aria-controls={formId}
          disabled={pending}
          onClick={() => setOpen(!open)}
        >
          {msg(open ? "hide" : "request")}
        </Button>
      </Inline>
      <div id={formId} hidden={!open}>
        <Form method="post" onSubmit={submit}>
          <FormSection legend={msg("items")} disabled={pending}>
            {items.map((item) => (
              <NumberField
                key={item.id}
                name={`quantity-${item.id}`}
                label={intl.formatMessage(itemQuantity, {
                  name: item.name,
                  colour: item.colour,
                  size: item.size,
                })}
                min={0}
                max={item.quantity}
                step={1}
                defaultValue="0"
                required
              />
            ))}
            <SelectField
              label={msg("reason")}
              placeholder={msg("chooseReason")}
              options={returnReasons.map((value) => ({ value, label: msg(value) }))}
              value={reason}
              disabled={pending}
              onValueChange={(value) =>
                setReason(returnReasons.find((entry) => entry === value) ?? null)
              }
            />
            <TextAreaField name="note" label={msg("note")} rows={3} maxLength={returnNoteLimit} />
          </FormSection>
          {reason ? <Text>{feeLabel}</Text> : null}
          <Inline>
            <Button type="submit" disabled={pending}>
              {msg(pending ? "submitting" : "submit")}
            </Button>
          </Inline>
          <output>{feedback ? msg(feedback) : null}</output>
        </Form>
      </div>
    </Stack>
  );
}
