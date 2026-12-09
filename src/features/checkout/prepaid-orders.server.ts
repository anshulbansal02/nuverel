import type { CheckoutResult } from "./checkout";
import type { PaymentProof, PaymentProvider, PaymentSession } from "./payment-provider.server";

export const prepaidHoldSeconds = 15 * 60;

type PrepaidOrder = {
  id: string;
  reference: string;
  amountPaise: number;
  expiresAt: number;
  sessionId: string | null;
  status: "pending" | "paid" | "expired" | "review";
};

async function createPaymentSession(
  db: D1Database,
  provider: PaymentProvider,
  order: PrepaidOrder,
) {
  const claim = await db
    .prepare(
      `UPDATE payments SET creation_started_at = unixepoch()
     WHERE order_id = ? AND creation_started_at IS NULL AND provider_session_id IS NULL
     RETURNING order_id`,
    )
    .bind(order.id)
    .first();

  let session: PaymentSession | null;
  if (claim) {
    try {
      session = await provider.createSession(order);
    } catch {
      session = await provider.findSession(order.reference);
    }
  } else {
    session = await provider.findSession(order.reference);
  }
  if (!session) return null;
  if (session.reference !== order.reference || session.amountPaise !== order.amountPaise) {
    throw new Error("Payment session needs reconciliation");
  }
  await db
    .prepare(
      `UPDATE payments SET provider_session_id = ?
     WHERE order_id = ? AND provider_session_id IS NULL`,
    )
    .bind(session.id, order.id)
    .run();
  return db
    .prepare("SELECT provider_session_id FROM payments WHERE order_id = ?")
    .bind(order.id)
    .first<string>("provider_session_id");
}

async function confirmCaptured(
  db: D1Database,
  orderId: string,
  paymentId: string,
  webhookStatements: D1PreparedStatement[] = [],
) {
  const statements = [
    db
      .prepare(
        `UPDATE orders SET allocation_state = CASE
          WHEN hold_expires_at > unixepoch() THEN 'committed' ELSE 'released' END
         WHERE id = ? AND allocation_state = 'held'`,
      )
      .bind(orderId),
    db
      .prepare(
        `UPDATE payments SET provider_payment_id = ?, status = CASE
        WHEN (SELECT allocation_state FROM orders WHERE id = ?) = 'committed' THEN 'paid'
        ELSE 'review' END
       WHERE order_id = ? AND status IN ('pending', 'expired')`,
      )
      .bind(paymentId, orderId, orderId),
    db.prepare("SELECT status FROM payments WHERE order_id = ?").bind(orderId),
  ];
  statements.push(...webhookStatements);
  const [, , saved] = await db.batch<{ status: PrepaidOrder["status"] }>(statements);
  return saved?.results[0]?.status === "paid";
}

export async function recordCapturedPayment(
  db: D1Database,
  capture: {
    provider: string;
    eventId: string;
    sessionId: string;
    paymentId: string;
    amount: number;
  },
) {
  const duplicate = await db
    .prepare("SELECT 1 FROM payment_events WHERE provider = ? AND event_id = ?")
    .bind(capture.provider, capture.eventId)
    .first();
  if (duplicate) return;

  const order = await db
    .prepare(
      `SELECT o.id, o.total_paise AS amount
       FROM payments p JOIN orders o ON o.id = p.order_id
       WHERE p.provider = ? AND p.provider_session_id = ?`,
    )
    .bind(capture.provider, capture.sessionId)
    .first<{ id: string; amount: number }>();
  if (!order) return;
  const receipt = db
    .prepare(
      `INSERT INTO payment_events (provider, event_id, order_id, provider_payment_id, captured_amount_paise)
       VALUES (?, ?, ?, ?, ?) ON CONFLICT (provider, event_id) DO NOTHING`,
    )
    .bind(capture.provider, capture.eventId, order.id, capture.paymentId, capture.amount);
  if (order.amount !== capture.amount) {
    await db.batch([
      db
        .prepare(
          "UPDATE orders SET allocation_state = 'released' WHERE id = ? AND allocation_state = 'held'",
        )
        .bind(order.id),
      db.prepare("UPDATE payments SET status = 'review' WHERE order_id = ?").bind(order.id),
      receipt,
    ]);
    return;
  }
  const captureConflict = db
    .prepare(`UPDATE payments SET status = 'review' WHERE order_id = ?
      AND status = 'paid' AND provider_payment_id <> ?`)
    .bind(order.id, capture.paymentId);
  await confirmCaptured(db, order.id, capture.paymentId, [receipt, captureConflict]);
}

async function expireHold(db: D1Database, id: string) {
  const [, saved] = await db.batch<{ status: PrepaidOrder["status"] }>([
    db
      .prepare(
        `UPDATE orders SET allocation_state = 'released'
       WHERE id = ? AND allocation_state = 'held' AND hold_expires_at <= unixepoch()`,
      )
      .bind(id),
    db
      .prepare(
        `UPDATE payments SET status = CASE
        WHEN status = 'pending' AND (SELECT allocation_state FROM orders WHERE id = ?) = 'released'
        THEN 'expired' ELSE status END
       WHERE order_id = ? RETURNING status`,
      )
      .bind(id, id),
  ]);
  return saved?.results[0]?.status;
}

export async function readPrepaidOrder(
  db: D1Database,
  provider: PaymentProvider,
  key: string,
  proof?: PaymentProof,
): Promise<CheckoutResult> {
  const order = await db
    .prepare(
      `SELECT o.id, o.reference, o.total_paise AS amountPaise,
            o.hold_expires_at AS expiresAt, p.provider_session_id AS sessionId, p.status
     FROM orders o JOIN payments p ON p.order_id = o.id
     WHERE o.submission_key = ? AND p.provider = ?`,
    )
    .bind(key, provider.id)
    .first<PrepaidOrder>();
  if (!order) return { status: "invalid" };

  const placed = {
    status: "placed",
    reference: order.reference,
    due: order.amountPaise,
    method: "prepaid",
  } as const;
  const review = { status: "paymentReview", reference: order.reference } as const;
  if (order.status === "paid") return placed;
  if (order.status === "review") return review;

  const expired = order.expiresAt <= Math.floor(Date.now() / 1000);
  if (proof && (proof.orderId !== order.sessionId || !(await provider.verifyProof(proof)))) {
    return { status: "invalid" };
  }
  if (expired && order.status === "pending") {
    const status = await expireHold(db, order.id);
    if (status === "paid") return placed;
    if (status === "review") return review;
  }
  const sessionId =
    order.sessionId ?? (expired ? null : await createPaymentSession(db, provider, order));
  if (sessionId) {
    const payment = await provider
      .readPayment(sessionId, order.amountPaise)
      .catch((error: unknown) => {
        if (!expired) throw error;
        return null;
      });
    if (payment?.status === "captured") {
      return (await confirmCaptured(db, order.id, payment.id)) ? placed : review;
    }
    if (payment?.status === "pending" && !expired) return { status: "paymentPending" };
  }
  if (expired) return { status: "paymentExpired" };
  if (proof || !sessionId) return { status: "paymentPending" };
  return {
    status: "paymentReady",
    publicKey: provider.publicKey,
    orderId: sessionId,
    amountPaise: order.amountPaise,
    expiresAt: order.expiresAt,
  };
}

export async function releaseExpiredHolds(db: D1Database) {
  const { results } = await db
    .prepare(
      `SELECT id FROM orders
     WHERE allocation_state = 'held' AND hold_expires_at <= unixepoch()
     ORDER BY hold_expires_at, id LIMIT 10`,
    )
    .all<{ id: string }>();
  await Promise.all(results.map(({ id }) => expireHold(db, id)));
}
