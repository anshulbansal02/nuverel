import { useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { defineMessages, useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import { FieldRow, Form, TextField } from "../../lib/ui/form";
import { recordOrderInvoice } from "./load-orders";
import { orderMessages } from "./messages";

const messages = defineMessages({
  invoiceNumber: { id: "orders.invoice.number", defaultMessage: "Invoice number" },
  invoiceDate: { id: "orders.invoice.date", defaultMessage: "Invoice date" },
  invoiceHelp: {
    id: "orders.invoice.help",
    defaultMessage:
      "Use this number in your billing tool, then enter the date on the issued invoice.",
  },
  generate: { id: "orders.invoice.generate", defaultMessage: "Generate invoice number" },
  generating: { id: "orders.invoice.generating", defaultMessage: "Generating invoice number…" },
  start: { id: "orders.packing.start", defaultMessage: "Start packing" },
  saving: { id: "orders.packing.startSaving", defaultMessage: "Saving invoice…" },
  alreadyRecorded: {
    id: "orders.invoice.alreadyRecorded",
    defaultMessage: "An invoice has already been recorded for this order.",
  },
  invalidDate: {
    id: "orders.invoice.invalidDate",
    defaultMessage: "Enter an issue date between the day the number was generated and today.",
  },
  seriesFull: {
    id: "orders.invoice.seriesFull",
    defaultMessage: "This invoice series has no numbers left.",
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
  invoiceNumber,
}: {
  reference: string;
  available: boolean;
  invoiceNumber: string | null;
}) {
  const router = useRouter();
  const intl = useIntl();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] =
    useState<Exclude<Awaited<ReturnType<typeof recordOrderInvoice>>, "recorded" | "generated">>();

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    setPending(true);
    setFeedback(undefined);
    try {
      const result = await recordOrderInvoice({
        data: invoiceNumber
          ? { action: "issue", reference, issuedOn: String(fields.get("issuedOn") ?? "") }
          : { action: "generate", reference },
      });
      if (result !== "recorded" && result !== "generated") setFeedback(result);
      if (
        result === "recorded" ||
        result === "generated" ||
        result === "alreadyRecorded" ||
        result === "ineligible"
      ) {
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
          {invoiceNumber ? (
            <FieldRow>
              <TextField
                name="number"
                label={intl.formatMessage(invoiceLabels.number)}
                description={intl.formatMessage(messages.invoiceHelp)}
                defaultValue={invoiceNumber}
                readOnly
              />
              <TextField
                name="issuedOn"
                type="date"
                label={intl.formatMessage(invoiceLabels.date)}
                required
                readOnly={pending}
              />
            </FieldRow>
          ) : null}
          <div>
            <Button type="submit" disabled={pending}>
              {intl.formatMessage(
                invoiceNumber
                  ? pending
                    ? messages.saving
                    : messages.start
                  : pending
                    ? messages.generating
                    : messages.generate,
              )}
            </Button>
          </div>
        </>
      ) : null}
      <output>{feedback ? intl.formatMessage(messages[feedback]) : null}</output>
    </Form>
  );
}
