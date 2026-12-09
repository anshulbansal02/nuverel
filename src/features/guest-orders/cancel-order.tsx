import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useIntl } from "react-intl";
import { ConfirmationDialog } from "../../lib/ui/confirmation-dialog";
import { Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import { cancelGuestOrder } from "./load-guest-orders";
import { guestOrderMessages as messages } from "./messages";

export function CancelOrder({
  reference,
  prepaid,
  canCancel,
  packingStarted,
}: {
  reference: string;
  prepaid: boolean;
  canCancel: boolean;
  packingStarted: boolean;
}) {
  const { formatMessage: msg } = useIntl();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<"cancelChanged" | "cancelError" | "wait">();

  async function confirm() {
    setPending(true);
    setFeedback(undefined);
    try {
      const result = await cancelGuestOrder({ data: reference });
      if (result === "wait") setFeedback("wait");
      else if (result === "unavailable") setFeedback("cancelError");
      else {
        if (result === "ineligible") setFeedback("cancelChanged");
        await router.invalidate();
      }
    } catch {
      setFeedback("cancelError");
    } finally {
      setPending(false);
    }
  }

  return (
    <Stack>
      {canCancel ? (
        <div>
          <ConfirmationDialog
            trigger={msg(messages.cancelOrder)}
            title={msg(messages.cancelTitle)}
            description={
              prepaid
                ? `${msg(messages.cancelDescription)} ${msg(messages.cancelPrepaidDescription)}`
                : msg(messages.cancelDescription)
            }
            dismiss={msg(messages.keepOrder)}
            confirm={msg(messages.cancelOrder)}
            pending={pending}
            onConfirm={confirm}
          />
        </div>
      ) : null}
      {packingStarted && !feedback ? <Text>{msg(messages.cancelChanged)}</Text> : null}
      <output>{feedback ? msg(messages[feedback]) : null}</output>
    </Stack>
  );
}
