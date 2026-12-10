import { useIntl } from "react-intl";
import { Stack } from "../../lib/ui/page";
import { RecordList, RecordListItem } from "../../lib/ui/record-list";
import { Text } from "../../lib/ui/text";
import { returnRefundMessages as messages } from "./messages";
import type { ReturnRefundPreview } from "./return-refund.server";

export function StaffReturnRefundPreview({ preview }: { preview: ReturnRefundPreview }) {
  const { formatMessage: msg, formatNumber } = useIntl();
  const money = (paise: number) =>
    formatNumber(paise / 100, { style: "currency", currency: "INR" });
  const { itemsPaise, discountPaise, returnFeePaise, amountPaise } = preview;

  return (
    <Stack>
      <RecordList>
        <RecordListItem
          title={msg(messages.preview)}
          fields={[
            { label: msg(messages.receivedItems), value: money(itemsPaise) },
            ...(discountPaise
              ? [{ label: msg(messages.discount), value: money(-discountPaise) }]
              : []),
            ...(returnFeePaise
              ? [{ label: msg(messages.returnFee), value: money(-returnFeePaise) }]
              : []),
            {
              label: msg(messages.amount),
              value: amountPaise === null ? msg(messages.unavailable) : money(amountPaise),
            },
          ]}
        />
      </RecordList>
      {amountPaise === null ? <Text>{msg(messages.verifyPayment)}</Text> : null}
      {preview.cashCollectionRequired ? <Text>{msg(messages.confirmCash)}</Text> : null}
      {preview.limitedByBalance ? <Text>{msg(messages.balanceLimit)}</Text> : null}
    </Stack>
  );
}
