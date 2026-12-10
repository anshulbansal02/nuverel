import type { ReturnReason } from "./return-request-schema";
import { returnPickupStatusSql, type ReturnPickupStatus } from "./return-pickup.server";
import { calculateReturnRefund } from "./return-refund.server";
import { returnReviewStatus, type ReturnReview } from "./return-review-schema";

type ReturnRecord = {
  id: string;
  requestedAt: number;
  reason: ReturnReason;
  note: string | null;
  shippingFeePaise: number;
  reviewedAt: number | null;
  declineMessage: string | null;
  closedAt: number | null;
  receivedAt: number | null;
  pickupStatus: ReturnPickupStatus;
  pickupWaybill: string | null;
};

type RequestedItem = {
  id: string;
  name: string;
  colour: string;
  size: string;
  quantity: number;
  receivedQuantity: number | null;
  restockedQuantity: number | null;
};

type RefundInputs = {
  paymentMethod: "cod" | "prepaid";
  paymentLimitPaise: number | null;
  reservedPaise: number;
};

type SavedReturnItem = RequestedItem & {
  orderedQuantity: number;
  unitPricePaise: number;
  lineDiscountPaise: number;
};

const latestRequest = `SELECT r.id FROM order_returns r JOIN orders o ON o.id = r.order_id
  WHERE o.reference = ? ORDER BY (r.closed_at IS NULL) DESC, r.requested_at DESC, r.rowid DESC LIMIT 1`;

export async function readStaffReturn(db: D1Database, reference: string) {
  const [requests, items] = await db.batch([
    db
      .prepare(`SELECT r.id, r.requested_at AS requestedAt, r.reason, r.shopper_note AS note,
      r.shipping_fee_paise AS shippingFeePaise, r.reviewed_at AS reviewedAt,
      r.decline_message AS declineMessage, r.closed_at AS closedAt, r.received_at AS receivedAt,
      ${returnPickupStatusSql} AS pickupStatus, pickup.waybill AS pickupWaybill,
      o.payment_method AS paymentMethod,
      CASE WHEN o.closed_at IS NULL AND o.allocation_state = 'committed'
        AND (o.payment_method = 'cod' OR (
          payment.status = 'paid' AND payment.provider_payment_id IS NOT NULL
          AND payment.provider_session_id IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM payment_events event WHERE event.order_id = o.id AND (
              event.provider != payment.provider OR event.provider_payment_id != payment.provider_payment_id
              OR event.captured_amount_paise != o.total_paise
            )
          )
        )) THEN o.total_paise END AS paymentLimitPaise,
      CASE WHEN r.received_at IS NULL THEN 0 ELSE (
        SELECT COALESCE(SUM(refund.amount_paise), 0) FROM refunds refund
        WHERE refund.order_id = o.id
      ) END AS reservedPaise
      FROM order_returns r JOIN orders o ON o.id = r.order_id
      LEFT JOIN return_shipments pickup ON pickup.return_id = r.id
      LEFT JOIN payments payment ON payment.order_id = o.id
      WHERE r.id = (${latestRequest})`)
      .bind(reference),
    db
      .prepare(`SELECT x.variant_id AS id, i.product_name AS name, i.colour, i.size, x.quantity,
        x.received_quantity AS receivedQuantity, x.restocked_quantity AS restockedQuantity,
        i.quantity AS orderedQuantity, i.unit_price_paise AS unitPricePaise,
        i.discount_paise AS lineDiscountPaise
      FROM order_return_items x JOIN order_items i ON i.order_id = x.order_id AND i.variant_id = x.variant_id
      WHERE x.return_id = (${latestRequest}) ORDER BY i.product_name, i.variant_id`)
      .bind(reference),
  ]);
  const result = requests?.results[0] as (ReturnRecord & RefundInputs) | undefined;
  if (!result) return null;
  const { paymentLimitPaise, reservedPaise, paymentMethod, ...request } = result;
  const savedItems = (items?.results ?? []) as SavedReturnItem[];
  const receiptedItems = savedItems.filter(
    (item): item is SavedReturnItem & { receivedQuantity: number } =>
      item.receivedQuantity !== null,
  );
  const refundPreview =
    request.receivedAt !== null &&
    request.closedAt === null &&
    receiptedItems.length > 0 &&
    receiptedItems.length === savedItems.length
      ? calculateReturnRefund(receiptedItems, request.shippingFeePaise, {
          method: paymentMethod,
          paymentLimitPaise,
          reservedPaise,
        })
      : null;
  return {
    ...request,
    status: returnReviewStatus(request.reviewedAt, request.declineMessage),
    items: savedItems.map(
      ({ id, name, colour, size, quantity, receivedQuantity, restockedQuantity }) => ({
        id,
        name,
        colour,
        size,
        quantity,
        receivedQuantity,
        restockedQuantity,
      }),
    ),
    refundPreview,
  };
}

export async function decideStaffReturn(db: D1Database, review: ReturnReview) {
  const message = review.decision === "decline" ? review.message : null;
  const changed = await db
    .prepare(`UPDATE order_returns SET reviewed_at = unixepoch(), decline_message = ?1,
      closed_at = CASE WHEN ?1 IS NOT NULL THEN unixepoch() END
      WHERE id = ?2 AND order_id = (SELECT id FROM orders WHERE reference = ?3)
        AND reviewed_at IS NULL AND closed_at IS NULL
      RETURNING id`)
    .bind(message, review.returnId, review.reference)
    .first<string>("id");
  return changed ? "saved" : "changed";
}
