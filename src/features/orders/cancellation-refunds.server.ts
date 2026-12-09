import type { PaymentProvider } from "../checkout/payment-provider.server";

const maxAttempts = 12;
const retrySeconds = 30 * 60;
const maxStatusChecks = 40;
const statusCheckSeconds = 6 * 60 * 60;
export const refundRetryLimit = `CASE WHEN r.provider_refund_id IS NULL THEN ${maxAttempts} ELSE ${maxStatusChecks} END`;

type Refund = Parameters<PaymentProvider["processRefund"]>[0];

export async function processCancellationRefunds(db: D1Database, provider: PaymentProvider) {
  const { results } = await db
    .prepare(`UPDATE refunds SET attempted_at = unixepoch(), attempts = attempts + 1
    WHERE id IN (
      SELECT r.id FROM refunds r JOIN payments p ON p.order_id = r.order_id
      WHERE r.provider = ? AND r.reason = 'cancellation' AND r.confirmed_at IS NULL
        AND r.attempts < ${refundRetryLimit}
        AND (r.attempted_at IS NULL OR r.attempted_at <= unixepoch() -
          CASE WHEN r.provider_refund_id IS NULL THEN ? ELSE ? END)
        AND p.status = 'paid' AND p.provider_payment_id = r.provider_payment_id
        AND NOT EXISTS (SELECT 1 FROM payment_events e WHERE e.order_id = r.order_id
          AND (e.provider_payment_id <> r.provider_payment_id OR e.captured_amount_paise <> r.amount_paise))
      ORDER BY r.attempted_at, r.id LIMIT 3
    )
    RETURNING id, provider_payment_id AS paymentId, amount_paise AS amountPaise,
      provider_refund_id AS providerRefundId`)
    .bind(provider.id, retrySeconds, statusCheckSeconds)
    .all<Refund>();

  for (const refund of results) {
    const result = await provider.processRefund(refund).catch(() => null);
    if (!result) continue;
    await db
      .prepare(`UPDATE refunds SET provider_refund_id = ?,
      confirmed_at = CASE WHEN ? = 'processed' THEN unixepoch() END,
      attempts = CASE WHEN ? = 'failed' THEN ?
        WHEN provider_refund_id IS NULL AND ? = 'pending' THEN 0
        ELSE attempts END
      WHERE id = ? AND confirmed_at IS NULL AND (provider_refund_id IS NULL OR provider_refund_id = ?)`)
      .bind(
        result.id,
        result.status,
        result.status,
        maxStatusChecks,
        result.status,
        refund.id,
        result.id,
      )
      .run();
  }
}
