import type { ReturnRefundAction } from "./return-refund-action";
import { returnPaymentLimitSql } from "./return-refund.server";
import { readStaffReturn } from "./return-review.server";

const readyReturn = `FROM order_returns r JOIN orders o ON o.id = r.order_id
  LEFT JOIN payments payment ON payment.order_id = o.id
  WHERE r.id = ? AND o.reference = ? AND r.closed_at IS NULL AND r.received_at IS NOT NULL
    AND r.decline_message IS NULL AND NOT EXISTS (SELECT 1 FROM refunds existing WHERE existing.return_id = r.id)`;

export async function saveReturnRefund(
  db: D1Database,
  input: Exclude<ReturnRefundAction, { action: "check" }>,
  providerId?: string,
) {
  const request = await readStaffReturn(db, input.reference);
  if (request?.id !== input.returnId) return "changed" as const;
  if (request.refundStatus) return "alreadySaved" as const;
  const preview = request.refundPreview;
  const expectedAmount = input.action === "close" ? 0 : input.amountPaise;
  if (
    !preview ||
    preview.limitedByBalance ||
    preview.amountPaise !== expectedAmount ||
    (input.action === "issue" && (request.paymentMethod !== "prepaid" || !providerId)) ||
    (input.action === "recordCod" && request.paymentMethod !== "cod")
  )
    return "changed" as const;

  if (input.action === "close") {
    const closed = await db
      .prepare(`UPDATE order_returns SET closed_at = unixepoch()
      WHERE id IN (SELECT r.id ${readyReturn} AND (${returnPaymentLimitSql}) IS NOT NULL)
      RETURNING id`)
      .bind(input.returnId, input.reference)
      .first();
    return closed ? ("saved" as const) : ("changed" as const);
  }

  const manualReference = input.action === "recordCod" ? input.manualReference : null;
  const provider = input.action === "issue" ? providerId : null;
  const [created] = await db.batch<{ id: string }>([
    db
      .prepare(`INSERT INTO refunds (
        order_id, return_id, amount_paise, reason, provider, provider_payment_id, manual_reference, confirmed_at
      )
      SELECT o.id, r.id, ?, 'return', ?,
        CASE WHEN o.payment_method = 'prepaid' THEN payment.provider_payment_id END,
        ?, CASE WHEN o.payment_method = 'cod' THEN unixepoch() END
      ${readyReturn}
        AND (o.payment_method = 'cod' OR payment.provider = ?)
        AND ? <= (${returnPaymentLimitSql}) - (
          SELECT COALESCE(SUM(prior.amount_paise), 0) FROM refunds prior WHERE prior.order_id = o.id
        )
      ON CONFLICT DO NOTHING RETURNING id`)
      .bind(
        expectedAmount,
        provider ?? null,
        manualReference,
        input.returnId,
        input.reference,
        provider ?? null,
        expectedAmount,
      ),
    db
      .prepare(`UPDATE order_returns SET closed_at = unixepoch()
      WHERE id = ? AND closed_at IS NULL AND EXISTS (
        SELECT 1 FROM refunds WHERE return_id = order_returns.id AND confirmed_at IS NOT NULL
      )`)
      .bind(input.returnId),
  ]);
  if (created?.results.length) return "saved" as const;
  const saved = await readStaffReturn(db, input.reference);
  if (saved?.id === input.returnId && saved.refundStatus) return "alreadySaved" as const;
  return input.action === "recordCod"
    ? ("referenceOrAmountChanged" as const)
    : ("changed" as const);
}
