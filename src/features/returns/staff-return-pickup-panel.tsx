import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../lib/ui/button";
import { ConfirmationDialog } from "../../lib/ui/confirmation-dialog";
import { Inline, Stack } from "../../lib/ui/page";
import { RecordList, RecordListItem } from "../../lib/ui/record-list";
import { Text } from "../../lib/ui/text";
import { returnPickupMessages as messages, staffReturnMessages } from "./messages";
import type { ReturnPickupAction } from "./return-pickup-schema";
import type { ReturnPickupStatus } from "./return-pickup.server";
import { saveStaffReturnPickup } from "./staff-return-pickup";

export function StaffReturnPickup({
  returnId,
  reference,
  status,
  waybill,
  available,
}: {
  returnId: string;
  reference: string;
  status: ReturnPickupStatus;
  waybill: string | null;
  available: boolean;
}) {
  const { formatMessage: msg } = useIntl();
  const router = useRouter();
  const [pending, setPending] = useState<ReturnPickupAction["action"]>();
  const [feedback, setFeedback] = useState<
    Awaited<ReturnType<typeof saveStaffReturnPickup>> | "stillUnconfirmed"
  >();

  async function update(action: ReturnPickupAction["action"]) {
    if (pending) return;
    setPending(action);
    setFeedback(undefined);
    try {
      const result = await saveStaffReturnPickup({ data: { returnId, reference, action } });
      setFeedback(action === "check" && result === "review" ? "stillUnconfirmed" : result);
      await router.invalidate();
    } catch {
      setFeedback("unavailable");
    } finally {
      setPending(undefined);
    }
  }

  const statusMessage =
    !available && status === "ready" ? messages.carrierUnavailable : messages[status];

  return (
    <Stack>
      <RecordList>
        <RecordListItem
          title={msg(messages.title)}
          fields={[
            { label: msg(messages.status), value: <output>{msg(statusMessage)}</output> },
            ...(waybill ? [{ label: msg(messages.waybill), value: waybill }] : []),
          ]}
        />
      </RecordList>
      {status === "review" ? <Text>{msg(messages.reviewHelp)}</Text> : null}
      {available && status === "ready" ? (
        <Inline>
          <ConfirmationDialog
            trigger={msg(messages.book)}
            title={msg(messages.book)}
            description={msg(messages.confirmDescription)}
            dismiss={msg(staffReturnMessages.back)}
            confirm={msg(messages.confirm)}
            pendingAnnouncement={msg(messages.saving)}
            onConfirm={() => update("book")}
          />
        </Inline>
      ) : null}
      {available && (status === "booking" || status === "review") ? (
        <Inline>
          <Button
            type="button"
            variant="outline"
            disabled={Boolean(pending)}
            onClick={() => update("check")}
          >
            {msg(messages.check)}
          </Button>
        </Inline>
      ) : null}
      <output>
        {pending
          ? pending === "check" && msg(messages.checking)
          : feedback && feedback !== status
            ? msg(feedback === "forbidden" ? staffReturnMessages.forbidden : messages[feedback])
            : null}
      </output>
    </Stack>
  );
}
