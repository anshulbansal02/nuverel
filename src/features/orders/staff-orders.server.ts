const pageSize = 25;
const paymentStatus = `CASE WHEN o.payment_method = 'cod' THEN 'cod' ELSE COALESCE(p.status, 'review') END`;

type OrderSummary = {
  reference: string;
  createdAt: number;
  totalPaise: number;
  payment: "cod" | "pending" | "paid" | "expired" | "review";
};

export async function readOrders(db: D1Database, before: string | undefined) {
  const query = `SELECT o.reference, unixepoch(o.created_at) AS createdAt,
       o.total_paise AS totalPaise,
       ${paymentStatus} AS payment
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

type OrderDetails = Pick<OrderSummary, "reference" | "totalPaise" | "payment"> & {
  recipient: string;
  phone: string;
  address: string;
  city: string;
  region: string;
  pin: string;
  shippingPaise: number;
  couponCode: string | null;
  discountPaise: number;
};

type OrderItem = {
  sku: string;
  name: string;
  colour: string;
  size: string;
  quantity: number;
  unitPricePaise: number;
};

export async function readOrderDetails(db: D1Database, reference: string) {
  const [orders, items] = await db.batch([
    db
      .prepare(`SELECT o.reference, o.recipient_name AS recipient, o.phone, o.address_line AS address,
      o.city, o.region, o.pin, o.shipping_paise AS shippingPaise,
      o.total_paise AS totalPaise, o.coupon_code AS couponCode, o.discount_paise AS discountPaise,
      ${paymentStatus} AS payment
      FROM orders o LEFT JOIN payments p ON p.order_id = o.id WHERE o.reference = ?`)
      .bind(reference),
    db
      .prepare(`SELECT i.sku, i.product_name AS name, i.colour, i.size, i.quantity,
      i.unit_price_paise AS unitPricePaise
      FROM orders o JOIN order_items i ON i.order_id = o.id WHERE o.reference = ?
      ORDER BY i.product_name, i.sku, i.variant_id`)
      .bind(reference),
  ]);
  const order = orders?.results[0] as OrderDetails | undefined;
  return order ? { ...order, items: items?.results as OrderItem[] } : undefined;
}
