import { useState, type FormEvent } from "react";
import { defineMessage, defineMessages, useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import { Form, TextField } from "../../lib/ui/form";
import { Inline, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import {
  deliveryPinPattern,
  deliveryQuotePath,
  shippingChargePaise,
  type DeliveryQuote,
  type ShippingPolicy,
} from "./delivery-quote";

const messages = defineMessages({
  pin: { id: "delivery.pin", defaultMessage: "Delivery PIN code" },
  check: { id: "delivery.check", defaultMessage: "Check delivery" },
  free: { id: "delivery.free", defaultMessage: "Free delivery" },
  checking: { id: "delivery.checking", defaultMessage: "Checking delivery…" },
  invalid: { id: "delivery.invalid", defaultMessage: "Enter a 6-digit PIN code." },
  unsupported: {
    id: "delivery.unsupported",
    defaultMessage: "We don’t deliver to this PIN code yet.",
  },
  rateLimited: {
    id: "delivery.rateLimited",
    defaultMessage: "Too many checks. Wait a minute and try again.",
  },
  unavailable: {
    id: "delivery.unavailable",
    defaultMessage: "We couldn’t check delivery. Please try again.",
  },
});

const deliveryPolicy = defineMessage<{ fee: string; minimum: string }>({
  id: "delivery.policy",
  defaultMessage: "{fee} delivery. Free from {minimum} after discounts.",
});
const deliveryFee = defineMessage<{ fee: string; cod: "yes" | "no" }>({
  id: "delivery.fee",
  defaultMessage:
    "Estimated delivery {fee} before coupons · {cod, select, yes {Cash on delivery available} other {Prepaid only}}",
});
const freeEstimate = defineMessage<{ cod: "yes" | "no" }>({
  id: "delivery.freeEstimate",
  defaultMessage:
    "Estimated free delivery before coupons · {cod, select, yes {Cash on delivery available} other {Prepaid only}}",
});

export function DeliveryCheck({
  policy,
  subtotalPaise,
}: {
  policy: ShippingPolicy | null;
  subtotalPaise: number;
}) {
  const intl = useIntl();
  const [quote, setQuote] = useState<DeliveryQuote>();
  const [pending, setPending] = useState(false);
  const money = (paise: number) =>
    intl.formatNumber(paise / 100, {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });

  async function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const pin = String(new FormData(event.currentTarget).get("pin") ?? "").trim();
    if (!deliveryPinPattern.test(pin)) {
      setQuote({ status: "invalid" });
      return;
    }

    setQuote(undefined);
    setPending(true);
    try {
      const response = await fetch(`${deliveryQuotePath}?${new URLSearchParams({ pin })}`);
      setQuote((await response.json()) as DeliveryQuote);
    } catch {
      setQuote({ status: "unavailable" });
    } finally {
      setPending(false);
    }
  }

  let result = pending ? intl.formatMessage(messages.checking) : "";
  if (quote?.status === "available") {
    const fee = shippingChargePaise(quote, subtotalPaise);
    const cod = quote.allowsCod ? "yes" : "no";
    result =
      fee === 0
        ? intl.formatMessage(freeEstimate, { cod })
        : intl.formatMessage(deliveryFee, { fee: money(fee), cod });
  } else if (quote) {
    result = intl.formatMessage(messages[quote.status]);
  }

  const currentPolicy = quote?.status === "available" ? quote : policy;
  return (
    <Stack>
      {currentPolicy ? (
        <Text variant="detail">
          {shippingChargePaise(currentPolicy, 0) === 0
            ? intl.formatMessage(messages.free)
            : intl.formatMessage(deliveryPolicy, {
                fee: money(currentPolicy.feePaise),
                minimum: money(currentPolicy.freeShippingMinimumPaise),
              })}
        </Text>
      ) : null}
      <Form noValidate onSubmit={check}>
        <TextField
          name="pin"
          label={intl.formatMessage(messages.pin)}
          autoComplete="postal-code"
          inputMode="numeric"
          required
          maxLength={6}
          readOnly={pending}
          onValueChange={() => setQuote(undefined)}
        />
        <Inline>
          <Button type="submit" variant="outline" disabled={pending}>
            {intl.formatMessage(messages.check)}
          </Button>
        </Inline>
        <output>{result}</output>
      </Form>
    </Stack>
  );
}
