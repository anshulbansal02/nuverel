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
