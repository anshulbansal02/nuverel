import { useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { defineMessages, useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import { FieldRow, Form, TextField } from "../../lib/ui/form";
import { startOrderPacking } from "./load-orders";
import { orderMessages } from "./messages";

const messages = defineMessages({
  invoiceNumber: { id: "orders.invoice.number", defaultMessage: "Invoice number" },
  invoiceDate: { id: "orders.invoice.date", defaultMessage: "Invoice date" },
  invoiceHelp: {
    id: "orders.invoice.help",
    defaultMessage: "Use the number from the issued invoice.",
  },
  start: { id: "orders.packing.start", defaultMessage: "Start packing" },
  saving: { id: "orders.packing.startSaving", defaultMessage: "Saving invoice…" },
  alreadyRecorded: {
    id: "orders.invoice.alreadyRecorded",
    defaultMessage: "An invoice has already been recorded for this order.",
  },
  duplicate: {
    id: "orders.invoice.duplicate",
    defaultMessage: "That invoice number is already used for an order in this financial year.",
  },
  invalid: {
    id: "orders.invoice.invalid",
    defaultMessage:
      "Enter a valid invoice date and a number of up to 16 letters, digits, hyphens or slashes.",
  },
  invalidDate: {
    id: "orders.invoice.invalidDate",
    defaultMessage: "Enter today’s date or an earlier date.",
  },
  ineligible: {
    id: "orders.packing.startIneligible",
    defaultMessage: "This order is no longer eligible to start packing.",
  },
  error: { id: "orders.invoice.error", defaultMessage: "Couldn’t save the invoice. Try again." },
  forbidden: orderMessages.forbidden,
});

export const invoiceLabels = { number: messages.invoiceNumber, date: messages.invoiceDate };

export function StartPackingForm({
  reference,
  available,
}: {
  reference: string;
  available: boolean;
}) {
  const router = useRouter();
  const intl = useIntl();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] =
    useState<Exclude<Awaited<ReturnType<typeof startOrderPacking>>, "recorded">>();

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    setPending(true);
    setFeedback(undefined);
    try {
      const result = await startOrderPacking({
        data: {
          reference,
          number: String(fields.get("number") ?? ""),
          issuedOn: String(fields.get("issuedOn") ?? ""),
        },
      });
      if (result !== "recorded") setFeedback(result);
      if (result === "recorded" || result === "alreadyRecorded" || result === "ineligible") {
        await router.invalidate();
      }
    } catch {
      setFeedback("error");
    } finally {
      setPending(false);
    }
  }

  if (!available && !feedback) return null;
  return (
    <Form onSubmit={start}>
      {available ? (
        <>
          <FieldRow>
            <TextField
              name="number"
              label={intl.formatMessage(invoiceLabels.number)}
              description={intl.formatMessage(messages.invoiceHelp)}
              maxLength={16}
              required
              readOnly={pending}
            />
            <TextField
              name="issuedOn"
              type="date"
              label={intl.formatMessage(invoiceLabels.date)}
              required
              readOnly={pending}
            />
          </FieldRow>
          <div>
            <Button type="submit" disabled={pending}>
              {intl.formatMessage(pending ? messages.saving : messages.start)}
            </Button>
          </div>
        </>
      ) : null}
      <output>{feedback ? intl.formatMessage(messages[feedback]) : null}</output>
    </Form>
  );
}
