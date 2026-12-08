import { useState, type FormEvent } from "react";
import { defineMessage, defineMessages, useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import { Form, TextField } from "../../lib/ui/form";
import { Inline } from "../../lib/ui/page";
import { deliveryPinPattern, deliveryQuotePath, type DeliveryQuote } from "./delivery-quote";

const messages = defineMessages({
  pin: { id: "delivery.pin", defaultMessage: "Delivery PIN code" },
  check: { id: "delivery.check", defaultMessage: "Check delivery" },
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

const deliveryFee = defineMessage<{ fee: string; cod: "yes" | "no" }>({
  id: "delivery.fee",
  defaultMessage:
    "{fee} delivery · {cod, select, yes {Cash on delivery available} other {Prepaid only}}",
});

export function DeliveryCheck() {
  const intl = useIntl();
  const [quote, setQuote] = useState<DeliveryQuote>();
  const [pending, setPending] = useState(false);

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
    const fee = intl.formatNumber(quote.feePaise / 100, {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
    result = intl.formatMessage(deliveryFee, { fee, cod: quote.allowsCod ? "yes" : "no" });
  } else if (quote) {
    result = intl.formatMessage(messages[quote.status]);
  }

  return (
    <Form noValidate onSubmit={check}>
      <TextField
        name="pin"
        label={intl.formatMessage(messages.pin)}
        autoComplete="postal-code"
        inputMode="numeric"
        required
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
  );
}
