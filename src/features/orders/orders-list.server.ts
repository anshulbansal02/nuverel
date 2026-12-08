const pageSize = 25;

type OrderSummary = {
  reference: string;
  createdAt: number;
  totalPaise: number;
  payment: "cod" | "pending" | "paid" | "expired" | "review";
};

export async function readOrders(db: D1Database, before: string | undefined) {
  const query = `SELECT o.reference, unixepoch(o.created_at) AS createdAt,
       o.subtotal_paise + o.shipping_paise AS totalPaise,
       CASE WHEN o.payment_method = 'cod' THEN 'cod' ELSE COALESCE(p.status, 'review') END AS payment
    FROM orders o LEFT JOIN payments p ON p.order_id = o.id
    ${before ? "WHERE (o.created_at, o.reference) < (SELECT created_at, reference FROM orders WHERE reference = ?)" : ""}
    ORDER BY o.created_at DESC, o.reference DESC LIMIT ?`;
  const statement = db.prepare(query);
  const { results } = await (
    before ? statement.bind(before, pageSize + 1) : statement.bind(pageSize + 1)
  ).all<OrderSummary>();

  return {
    orders: results.slice(0, pageSize),
    older: results.length > pageSize ? results[pageSize - 1]?.reference : undefined,
  };
}
