type ReceivedItem = {
  orderedQuantity: number;
  receivedQuantity: number;
  unitPricePaise: number;
  lineDiscountPaise: number;
};

type RefundPayment = {
  method: "cod" | "prepaid";
  paymentLimitPaise: number | null;
  reservedPaise: number;
};

export function calculateReturnRefund(
  items: ReceivedItem[],
  shippingFeePaise: number,
  payment: RefundPayment,
) {
  let itemsPaise = 0;
  let itemsAfterDiscountPaise = 0;
  for (const item of items) {
    const quantity = BigInt(item.orderedQuantity);
    const unitPrice = BigInt(item.unitPricePaise);
    const received = BigInt(item.receivedQuantity);
    const lineNet = unitPrice * quantity - BigInt(item.lineDiscountPaise);
    itemsPaise += Number(unitPrice * received);
    itemsAfterDiscountPaise += Number((lineNet * received) / quantity);
  }
  const discountPaise = itemsPaise - itemsAfterDiscountPaise;
  const returnFeePaise = Math.min(itemsAfterDiscountPaise, shippingFeePaise);
  const merchandiseRefundPaise = itemsAfterDiscountPaise - returnFeePaise;
  const remainingPaise =
    payment.paymentLimitPaise === null
      ? null
      : Math.max(0, payment.paymentLimitPaise - payment.reservedPaise);
  const amountPaise =
    remainingPaise === null ? null : Math.min(remainingPaise, merchandiseRefundPaise);
  return {
    itemsPaise,
    discountPaise,
    returnFeePaise,
    amountPaise,
    limitedByBalance: remainingPaise !== null && remainingPaise < merchandiseRefundPaise,
    cashCollectionRequired: payment.method === "cod" && amountPaise !== null && amountPaise > 0,
  };
}

export type ReturnRefundPreview = ReturnType<typeof calculateReturnRefund>;
export const returnPaymentLimitSql = `CASE WHEN o.closed_at IS NULL
  AND o.allocation_state = 'committed'
  AND (o.payment_method = 'cod' OR (
    payment.status = 'paid' AND payment.provider_payment_id IS NOT NULL
    AND payment.provider_session_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM payment_events event WHERE event.order_id = o.id AND (
        event.provider != payment.provider OR event.provider_payment_id != payment.provider_payment_id
        OR event.captured_amount_paise != o.total_paise
      )
    )
  )) THEN o.total_paise END`;

export const returnRefundAttemptLimitSql =
  "CASE WHEN refund.provider_refund_id IS NULL THEN 8 ELSE 40 END";
export const returnRefundStatusSql = `CASE
  WHEN refund.confirmed_at IS NOT NULL THEN 'refunded'
  WHEN refund.failed_at IS NOT NULL OR refund.attempts >= (${returnRefundAttemptLimitSql}) THEN 'refundReview'
  WHEN refund.id IS NOT NULL THEN 'refundPending'
  WHEN r.received_at IS NOT NULL AND r.closed_at IS NOT NULL THEN 'closedWithoutRefund'
  END`;

export type ReturnRefundStatus =
  | "refunded"
  | "refundReview"
  | "refundPending"
  | "closedWithoutRefund";
