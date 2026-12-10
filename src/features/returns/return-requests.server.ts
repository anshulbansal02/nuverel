import { paysReverseShipping, type ReturnRequest } from "./return-request-schema";
import { returnRefundStatusSql, type ReturnRefundStatus } from "./return-refund.server";
import { returnReviewStatus } from "./return-review-schema";

const ownedOrder = `FROM orders o JOIN shopper_order_access a ON a.order_id = o.id
  WHERE o.reference = ? AND a.user_id = ?`;
const returnDeadline = "s.delivered_at + p.window_days * 86400";

export async function readShopperReturn(db: D1Database, userId: string, reference: string) {
  const row = await db
    .prepare(`SELECT ${returnDeadline} AS deadline,
      p.version AS policyVersion, p.change_of_mind_shipping_fee_paise AS shippingFeePaise,
      r.id AS requestId, r.shipping_fee_paise AS requestedFeePaise,
      r.reviewed_at AS reviewedAt, r.decline_message AS declineMessage, r.received_at AS receivedAt,
      CASE WHEN pickup.state = 'booked' THEN pickup.waybill END AS pickupWaybill,
      ${returnRefundStatusSql} AS refundStatus, refund.amount_paise AS refundAmountPaise
      FROM orders o JOIN shopper_order_access a ON a.order_id = o.id
      JOIN shipments s ON s.order_id = o.id AND s.delivered_at IS NOT NULL
      JOIN return_policy p ON p.id = 1
      LEFT JOIN order_returns r ON r.id = (
        SELECT latest.id FROM order_returns latest WHERE latest.order_id = o.id
        ORDER BY (latest.closed_at IS NULL) DESC, latest.requested_at DESC, latest.rowid DESC LIMIT 1
      )
      LEFT JOIN return_shipments pickup ON pickup.return_id = r.id
      LEFT JOIN refunds refund ON refund.return_id = r.id
      WHERE o.reference = ? AND a.user_id = ? AND o.closed_at IS NULL`)
    .bind(reference, userId)
    .first<{
      deadline: number;
      policyVersion: number;
      shippingFeePaise: number;
      requestId: string | null;
      requestedFeePaise: number | null;
      reviewedAt: number | null;
      declineMessage: string | null;
      pickupWaybill: string | null;
      receivedAt: number | null;
      refundStatus: ReturnRefundStatus | null;
      refundAmountPaise: number | null;
    }>();
  if (!row) return null;
  const status = returnReviewStatus(row.reviewedAt, row.declineMessage);
  if (row.requestId && row.requestedFeePaise !== null && status !== "declined") {
    return {
      status,
      shippingFeePaise: row.requestedFeePaise,
      pickupWaybill: status === "approved" ? row.pickupWaybill : null,
      received: status === "approved" && row.receivedAt !== null,
      refundStatus: row.refundStatus,
      refundAmountPaise: row.refundAmountPaise,
    } as const;
  }
  if (row.deadline < Math.floor(Date.now() / 1000))
    return { status: "expired", declineMessage: row.declineMessage } as const;
  return {
    status: "eligible",
    deadline: row.deadline,
    policyVersion: row.policyVersion,
    shippingFeePaise: row.shippingFeePaise,
    declineMessage: row.declineMessage,
  } as const;
}

export async function requestShopperReturn(db: D1Database, userId: string, request: ReturnRequest) {
  const id = crypto.randomUUID();
  const items = JSON.stringify(request.items);
  const [, , receipt] = await db.batch<{ status: "requested" | "alreadyRequested" | "reviewed" }>([
    db
      .prepare(`WITH selected AS (
        SELECT json_extract(value, '$.id') AS variant_id, json_extract(value, '$.quantity') AS quantity
        FROM json_each(?)
      )
      INSERT INTO order_returns (id, order_id, submission_key, reason, shopper_note, shipping_fee_paise)
      SELECT ?, o.id, ?, ?, NULLIF(?, ''),
        CASE WHEN ? THEN p.change_of_mind_shipping_fee_paise ELSE 0 END
      FROM orders o JOIN shopper_order_access a ON a.order_id = o.id
      JOIN shipments s ON s.order_id = o.id
      JOIN return_policy p ON p.id = 1
      WHERE o.reference = ? AND a.user_id = ? AND o.closed_at IS NULL
        AND s.delivered_at IS NOT NULL AND unixepoch() BETWEEN s.delivered_at AND ${returnDeadline}
        AND NOT EXISTS (
          SELECT 1 FROM order_returns prior WHERE prior.order_id = o.id
            AND prior.reviewed_at IS NOT NULL AND prior.decline_message IS NULL
        )
        AND p.version = ? AND NOT EXISTS (
          SELECT 1 FROM selected x LEFT JOIN order_items i
            ON i.order_id = o.id AND i.variant_id = x.variant_id
          WHERE i.variant_id IS NULL OR x.quantity > i.quantity
        )
      ON CONFLICT DO NOTHING`)
      .bind(
        items,
        id,
        request.submissionKey,
        request.reason,
        request.note,
        Number(paysReverseShipping(request.reason)),
        request.reference,
        userId,
        request.policyVersion,
      ),
    db
      .prepare(`INSERT INTO order_return_items (return_id, order_id, variant_id, quantity)
      SELECT r.id, r.order_id, json_extract(x.value, '$.id'), json_extract(x.value, '$.quantity')
      FROM order_returns r CROSS JOIN json_each(?) x WHERE r.id = ?`)
      .bind(items, id),
    db
      .prepare(`SELECT CASE WHEN r.reviewed_at IS NOT NULL THEN 'reviewed'
        WHEN r.submission_key = ? THEN 'requested' ELSE 'alreadyRequested' END AS status
      FROM order_returns r JOIN (SELECT o.id ${ownedOrder}) owned ON owned.id = r.order_id
      WHERE r.submission_key = ? OR r.closed_at IS NULL
      ORDER BY (r.submission_key = ?) DESC LIMIT 1`)
      .bind(
        request.submissionKey,
        request.reference,
        userId,
        request.submissionKey,
        request.submissionKey,
      ),
  ]);
  const status = receipt?.results[0]?.status;
  if (status) return status;
  const current = await readShopperReturn(db, userId, request.reference);
  if (current?.status === "eligible" && current.policyVersion !== request.policyVersion)
    return "policyChanged";
  return "ineligible";
}
