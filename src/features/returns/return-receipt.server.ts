import type { ReturnReceipt } from "./return-receipt-schema";

export const returnAwaitingReceipt = `r.closed_at IS NULL AND r.received_at IS NULL
  AND r.reviewed_at IS NOT NULL AND r.decline_message IS NULL AND o.closed_at IS NULL
  AND EXISTS (SELECT 1 FROM return_shipments pickup
    WHERE pickup.return_id = r.id AND pickup.state = 'booked')`;

export async function recordReturnReceipt(db: D1Database, receipt: ReturnReceipt) {
  const forOrder = `FROM order_returns r JOIN orders o ON o.id = r.order_id
    WHERE r.id = ? AND o.reference = ?`;
  const pending = `SELECT r.id ${forOrder} AND ${returnAwaitingReceipt}`;
  const [, recorded, existing] = await db.batch<{ receivedAt: number | null }>([
    db
      .prepare(`WITH counted AS (
        SELECT json_extract(value, '$.id') AS id,
          json_extract(value, '$.received') AS received,
          json_extract(value, '$.restocked') AS restocked FROM json_each(?)
      ),
      awaiting AS (${pending})
      UPDATE order_return_items AS item
      SET (received_quantity, restocked_quantity) = (
        SELECT received, restocked FROM counted WHERE id = item.variant_id
      )
      WHERE item.return_id IN (SELECT id FROM awaiting) AND item.received_quantity IS NULL
        AND (SELECT COUNT(DISTINCT id) FROM counted) =
          (SELECT COUNT(*) FROM order_return_items WHERE return_id = item.return_id)
        AND NOT EXISTS (
          SELECT 1 FROM counted c LEFT JOIN order_return_items line
            ON line.return_id = item.return_id AND line.variant_id = c.id
          WHERE line.variant_id IS NULL OR c.received > line.quantity
        )`)
      .bind(JSON.stringify(receipt.items), receipt.returnId, receipt.reference),
    db
      .prepare(`UPDATE order_returns SET received_at = unixepoch()
      WHERE id IN (${pending})
        AND EXISTS (SELECT 1 FROM order_return_items line WHERE line.return_id = order_returns.id)
        AND NOT EXISTS (
          SELECT 1 FROM order_return_items line
          WHERE line.return_id = order_returns.id AND line.received_quantity IS NULL
        )
      RETURNING received_at AS receivedAt`)
      .bind(receipt.returnId, receipt.reference),
    db
      .prepare(`SELECT r.received_at AS receivedAt ${forOrder}`)
      .bind(receipt.returnId, receipt.reference),
  ]);
  if (recorded?.results.length) return "saved" as const;
  return existing?.results[0]?.receivedAt != null
    ? ("alreadyRecorded" as const)
    : ("changed" as const);
}
