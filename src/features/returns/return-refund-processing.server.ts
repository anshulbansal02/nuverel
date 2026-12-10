import type { PaymentProvider } from "../checkout/payment-provider.server";
import { returnPaymentLimitSql, returnRefundAttemptLimitSql } from "./return-refund.server";

const checkCooldownSeconds = 60;
const retrySeconds = 30 * 60;
const pendingRetrySeconds = 6 * 60 * 60;

type RefundClaim = Parameters<PaymentProvider["processRefund"]>[0] & {
  previousAttempts: number;
  paymentTotalPaise: number;
  confirmedRefundedPaise: number;
  sessionId: string;
};
const refundTarget = `id, provider_refund_id AS providerRefundId,
  provider_payment_id AS paymentId, amount_paise AS amountPaise, attempts AS previousAttempts,
  (SELECT provider_session_id FROM payments WHERE order_id = refunds.order_id) AS sessionId,
  (SELECT total_paise FROM orders WHERE id = refunds.order_id) AS paymentTotalPaise,
  (SELECT COALESCE(SUM(credited.amount_paise), 0) FROM refunds credited
    WHERE credited.order_id = refunds.order_id AND credited.provider = refunds.provider
      AND credited.provider_payment_id = refunds.provider_payment_id
      AND credited.confirmed_at IS NOT NULL) AS confirmedRefundedPaise`;
const openOnlineRefund = `refund.reason = 'return' AND refund.provider = ?
  AND refund.confirmed_at IS NULL`;

async function saveResult(
  db: D1Database,
  claim: RefundClaim,
  result: Awaited<ReturnType<PaymentProvider["processRefund"]>>,
) {
  await db.batch([
    db
      .prepare(`UPDATE refunds SET provider_refund_id = ?,
      confirmed_at = CASE WHEN ? = 'processed' THEN unixepoch() END,
      failed_at = CASE WHEN ? = 'failed' THEN unixepoch() END,
      attempts = CASE WHEN provider_refund_id IS NULL AND ? = 'pending' THEN 0 ELSE attempts END
      WHERE id = ? AND confirmed_at IS NULL
        AND (provider_refund_id IS NULL OR provider_refund_id = ?)`)
      .bind(result.id, result.status, result.status, result.status, claim.id, result.id),
    db
      .prepare(`UPDATE order_returns SET closed_at = unixepoch()
      WHERE closed_at IS NULL AND id = (
        SELECT return_id FROM refunds WHERE id = ? AND confirmed_at IS NOT NULL
      )`)
      .bind(claim.id),
  ]);
}

export async function processReturnRefunds(db: D1Database, provider: PaymentProvider) {
  const { results } = await db
    .prepare(`UPDATE refunds AS refund
    SET attempted_at = unixepoch(), attempts = attempts + 1
    WHERE id IN (
      SELECT refund.id FROM refunds refund JOIN order_returns r ON r.id = refund.return_id
      JOIN orders o ON o.id = refund.order_id
      JOIN payments payment ON payment.order_id = o.id
      WHERE ${openOnlineRefund} AND refund.failed_at IS NULL
        AND refund.attempts < (${returnRefundAttemptLimitSql})
        AND (refund.attempted_at IS NULL OR refund.attempted_at <= unixepoch() -
          CASE WHEN refund.provider_refund_id IS NULL THEN ? ELSE ? END)
        AND (refund.provider_refund_id IS NOT NULL OR
          (payment.provider = refund.provider AND payment.provider_payment_id = refund.provider_payment_id
            AND (${returnPaymentLimitSql}) IS NOT NULL))
      ORDER BY refund.attempted_at, refund.id LIMIT 3
    )
    RETURNING ${refundTarget}`)
    .bind(provider.id, retrySeconds, pendingRetrySeconds)
    .all<RefundClaim>();
  for (const claim of results) {
    try {
      const recovered = claim.providerRefundId
        ? await provider.processRefund(claim)
        : claim.previousAttempts > 1
          ? await provider.findRefund(claim)
          : null;
      if (recovered) {
        await saveResult(db, claim, recovered);
        continue;
      }
      const balance = await provider.readRefundBalance({
        sessionId: claim.sessionId,
        paymentId: claim.paymentId,
        amountPaise: claim.paymentTotalPaise,
      });
      if (
        balance !== claim.paymentTotalPaise - claim.confirmedRefundedPaise ||
        balance < claim.amountPaise
      ) {
        await db
          .prepare(`UPDATE refunds AS refund SET attempts = (${returnRefundAttemptLimitSql})
          WHERE id = ? AND provider_refund_id IS NULL AND confirmed_at IS NULL`)
          .bind(claim.id)
          .run();
        continue;
      }
      await saveResult(db, claim, await provider.processRefund(claim));
    } catch {
      console.error("Could not confirm return refund");
    }
  }
}

export async function checkReturnRefund(
  db: D1Database,
  provider: PaymentProvider,
  target: { reference: string; returnId: string },
) {
  const claim = await db
    .prepare(`UPDATE refunds AS refund SET attempted_at = unixepoch()
    WHERE ${openOnlineRefund} AND refund.return_id = ?
      AND refund.order_id = (SELECT id FROM orders WHERE reference = ?)
      AND (refund.attempts > 0 OR refund.provider_refund_id IS NOT NULL)
      AND (refund.attempted_at IS NULL OR refund.attempted_at <= unixepoch() - ?)
    RETURNING ${refundTarget}`)
    .bind(provider.id, target.returnId, target.reference, checkCooldownSeconds)
    .first<RefundClaim>();
  if (!claim) return "unchanged" as const;
  const result = claim.providerRefundId
    ? await provider.processRefund(claim)
    : await provider.findRefund(claim);
  if (!result) return "unchanged" as const;
  await saveResult(db, claim, result);
  return "updated" as const;
}
