import { useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../lib/ui/button";
import { ConfirmationDialog } from "../../lib/ui/confirmation-dialog";
import { CheckboxField, Form, TextField } from "../../lib/ui/form";
import { Inline, Stack } from "../../lib/ui/page";
import { RecordList, RecordListItem } from "../../lib/ui/record-list";
import { Text } from "../../lib/ui/text";
import {
  confirmReturnRefundMessage,
  returnRefundMessages as messages,
  staffReturnMessages,
} from "./messages";
import { returnRefundAction, type ReturnRefundAction } from "./return-refund-action";
import type { readStaffReturn } from "./return-review.server";
import { StaffReturnRefundPreview } from "./staff-return-refund-preview";
import { updateStaffReturnRefund } from "./staff-return-refund";

export function StaffReturnRefund({
  reference,
  request,
  onlineAvailable,
}: {
  reference: string;
  request: NonNullable<Awaited<ReturnType<typeof readStaffReturn>>>;
  onlineAvailable: boolean;
}) {
  const { formatMessage: msg, formatNumber } = useIntl();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [cashCollected, setCashCollected] = useState(false);
  const [feedback, setFeedback] = useState<
    Awaited<ReturnType<typeof updateStaffReturnRefund>> | "invalid"
  >();
  const money = (paise: number) =>
    formatNumber(paise / 100, { style: "currency", currency: "INR" });
  const { refundStatus, refundAmountPaise, refundReference, refundPreview } = request;
  const target = { reference, returnId: request.id };
  const amount = refundPreview?.amountPaise ?? null;
  const online = request.paymentMethod === "prepaid";
  const canCheck = refundStatus === "refundPending" || refundStatus === "refundReview";

  async function save(action: ReturnRefundAction) {
    if (pending) return;
    setPending(true);
    setFeedback(undefined);
    try {
      const result = await updateStaffReturnRefund({ data: action });
      setFeedback(result);
      await router.invalidate();
    } catch {
      setFeedback("unavailable");
    } finally {
      setPending(false);
    }
  }

  function recordCod(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = returnRefundAction.safeParse({
      ...target,
      action: "recordCod",
      amountPaise: amount,
      cashCollected,
      manualReference: new FormData(event.currentTarget).get("reference"),
    });
    if (data.success) void save(data.data);
    else setFeedback("invalid");
  }

  return (
    <Stack>
      {refundStatus ? (
        <RecordList>
          <RecordListItem
            title={msg(messages.title)}
            fields={[
              {
                label: msg(messages.status),
                value: <output>{msg(messages[refundStatus])}</output>,
              },
              ...(refundAmountPaise !== null
                ? [{ label: msg(messages.refundAmount), value: money(refundAmountPaise) }]
                : []),
              ...(refundReference
                ? [{ label: msg(messages.reference), value: refundReference }]
                : []),
            ]}
          />
        </RecordList>
      ) : null}
      {refundPreview ? <StaffReturnRefundPreview preview={refundPreview} /> : null}
      {refundStatus === "refundReview" ? <Text>{msg(messages.recovery)}</Text> : null}
      {canCheck && onlineAvailable ? (
        <Inline>
          <Button
            type="button"
            variant="outline"
            onClick={() => save({ ...target, action: "check" })}
            pendingAnnouncement={msg(messages.saving)}
          >
            {msg(messages.check)}
          </Button>
        </Inline>
      ) : null}
      {amount !== null && !refundPreview?.limitedByBalance ? (
        amount === 0 || (online && onlineAvailable) ? (
          <Inline>
            <ConfirmationDialog
              trigger={msg(amount === 0 ? messages.close : messages.issue)}
              title={msg(amount === 0 ? messages.close : messages.issue)}
              description={
                amount === 0
                  ? msg(messages.closeDescription)
                  : msg(confirmReturnRefundMessage, { amount: money(amount) })
              }
              dismiss={msg(staffReturnMessages.back)}
              confirm={msg(messages.confirm)}
              pendingAnnouncement={msg(messages.saving)}
              onConfirm={() =>
                save(
                  amount === 0
                    ? { ...target, action: "close" }
                    : { ...target, action: "issue", amountPaise: amount },
                )
              }
            />
          </Inline>
        ) : !online ? (
          <Form
            method="post"
            onSubmit={recordCod}
            aria-busy={pending}
            aria-label={msg(messages.recordCod)}
          >
            <TextField
              name="reference"
              label={msg(messages.reference)}
              required
              maxLength={100}
              readOnly={pending}
            />
            <CheckboxField
              label={msg(messages.confirmCashRefund)}
              checked={cashCollected}
              disabled={pending}
              onCheckedChange={setCashCollected}
            />
            <Inline>
              <Button type="submit" disabled={pending}>
                {msg(messages.recordCod)}
              </Button>
            </Inline>
          </Form>
        ) : (
          <Text>{msg(messages.providerUnavailable)}</Text>
        )
      ) : null}
      <output>
        {pending
          ? msg(messages.saving)
          : feedback
            ? msg(
                feedback === "forbidden"
                  ? staffReturnMessages.forbidden
                  : feedback === "unavailable"
                    ? messages.actionUnavailable
                    : messages[feedback],
              )
            : null}
      </output>
    </Stack>
  );
}
