import type { Contact } from "./contacts";
import { cancellableOrder, recentOrderSeconds } from "../orders/order-cancellation.server";

const history = "(o.closed_at IS NULL OR o.closed_at >= unixepoch() - ?)";

export async function findClaimableOrder(
  db: D1Database,
  reference: string,
  digest: string,
  { channel, destination }: Contact,
) {
  return db
    .prepare(`SELECT o.id FROM orders o JOIN shopper_order_access a ON a.order_id = o.id
    WHERE o.reference = ? AND a.checkout_digest = ? AND a.expires_at > unixepoch()
      AND o.allocation_state = 'committed'
      AND CASE ? WHEN 'sms' THEN substr(o.phone, -10) = substr(?, -10) ELSE o.email = ? END`)
    .bind(reference, digest, channel, destination, destination)
    .first<string>("id");
}

export async function hasClaimedOrders(db: D1Database, { channel, destination }: Contact) {
  return Boolean(
    await db
      .prepare(`SELECT 1 FROM shopper_users u
    JOIN shopper_order_access a ON a.user_id = u.id
    WHERE CASE ? WHEN 'sms' THEN u.phoneNumberVerified AND u.phoneNumber = ?
      ELSE u.emailVerified AND u.email = ? END LIMIT 1`)
      .bind(channel, destination, destination)
      .first(),
  );
}

export async function claimOrder(
  db: D1Database,
  orderId: string,
  digest: string,
  userId: string,
  { channel, destination }: Contact,
) {
  const result = await db
    .prepare(`UPDATE shopper_order_access
    SET user_id = ?, checkout_digest = NULL, expires_at = NULL
    WHERE order_id = ? AND checkout_digest = ? AND expires_at > unixepoch()
      AND EXISTS (SELECT 1 FROM orders o WHERE o.id = shopper_order_access.order_id
        AND o.allocation_state = 'committed'
        AND CASE ? WHEN 'sms' THEN substr(o.phone, -10) = substr(?, -10) ELSE o.email = ? END)`)
    .bind(userId, orderId, digest, channel, destination, destination)
    .run();
  if (result.meta.changes === 1) return true;
  return Boolean(
    await db
      .prepare("SELECT 1 FROM shopper_order_access WHERE order_id = ? AND user_id = ?")
      .bind(orderId, userId)
      .first(),
  );
}

type ShopperOrder = {
  reference: string;
  date: string;
  total: number;
  closed: number | null;
  tracking: string | null;
  packed: number | null;
  collected: number | null;
  delivered: number | null;
  cancellation: "review" | "cancelled" | null;
  refund: "refundPending" | "refundConfirmed" | null;
  canCancel: 0 | 1;
  prepaid: 0 | 1;
  packingStarted: 0 | 1;
};

const orderSummary = `SELECT o.reference, o.created_at AS date, o.total_paise AS total,
  o.closed_at AS closed, CASE WHEN c.order_id IS NULL THEN s.waybill END AS tracking,
  s.packed_at AS packed, s.collected_at AS collected, s.delivered_at AS delivered,
  (i.issued_on IS NOT NULL OR s.packed_at IS NOT NULL) AS packingStarted,
  c.state AS cancellation,
  CASE WHEN r.id IS NOT NULL THEN
    CASE WHEN r.confirmed_at IS NULL THEN 'refundPending' ELSE 'refundConfirmed' END END AS refund,
  CASE WHEN c.order_id IS NULL AND ${cancellableOrder} THEN 1 ELSE 0 END AS canCancel,
  o.payment_method = 'prepaid' AS prepaid
  FROM shopper_order_access a JOIN orders o ON o.id = a.order_id
  LEFT JOIN shipments s ON s.order_id = o.id AND s.state = 'booked' AND s.carrier = 'delhivery'
  LEFT JOIN order_invoices i ON i.order_id = o.id
  LEFT JOIN order_cancellations c ON c.order_id = o.id
  LEFT JOIN refunds r ON r.order_id = o.id AND r.reason = 'cancellation'
  WHERE a.user_id = ? AND ${history}`;

export async function listShopperOrders(db: D1Database, userId: string, offset: number) {
  const { results } = await db
    .prepare(`${orderSummary} ORDER BY o.created_at DESC, o.id DESC LIMIT 21 OFFSET ?`)
    .bind(userId, recentOrderSeconds, offset)
    .all<ShopperOrder>();
  return { orders: results.slice(0, 20), hasMore: results.length > 20 };
}

export async function readShopperOrder(db: D1Database, userId: string, reference: string) {
  const order = await db
    .prepare(`${orderSummary} AND o.reference = ?`)
    .bind(userId, recentOrderSeconds, reference)
    .first<ShopperOrder>();
  if (!order) return null;
  const { results: items } = await db
    .prepare(`SELECT i.variant_id AS id, i.product_name AS name,
    i.colour, i.size, i.quantity, i.unit_price_paise * i.quantity - i.discount_paise AS total
    FROM order_items i JOIN orders o ON o.id = i.order_id
    JOIN shopper_order_access a ON a.order_id = o.id
    WHERE a.user_id = ? AND ${history} AND o.reference = ? ORDER BY i.product_name, i.variant_id`)
    .bind(userId, recentOrderSeconds, reference)
    .all<{
      id: string;
      name: string;
      colour: string;
      size: string;
      quantity: number;
      total: number;
    }>();
  return { ...order, items };
}
