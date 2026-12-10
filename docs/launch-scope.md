# Launch scope

Nuverel has one public launch for the agreed feature set. Build and deploy features to private QA in batches. Complete the agreed workflows and launch checks before opening public checkout.

| Area                       | Status                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------ |
| Products                   | Separate Women and Men shop sections. Catalog data determines the categories and products. |
| Inventory                  | Track stock independently for each product's size and color combination.                   |
| Shipping region            | India only at launch.                                                                      |
| Payment options            | Prepaid payment and cash on delivery (COD) at launch.                                      |
| Order and fulfillment flow | Confirm COD immediately after saving the order. Fulfillment is open.                       |
| Add to bag                 | After a successful add, keep the shopper on the product page and show confirmation.        |

## Catalog

- Women’s preview assortment can use co-ord sets, kurtas, and tops from the available photography. There are also photos of shirt dresses. The exact launch assortment depends on confirmed stock.
- Trenzura’s local catalog groups short tops under Tunics and also lists Co-ord Sets. Its local export and Nuverel’s current photo folders contain no identified menswear. Use clearly marked sample menswear in the preview.
- The preview menswear photo is by Abdelhak Elghali. Replace it with product photography before publishing menswear for sale. [Pexels photo](https://www.pexels.com/photo/man-in-green-button-down-shirt-12475975/)
- Store staff can publish and reorder collections and update storefront editorial content without a code change or deploy.
- Store staff can add product drafts manually and create or update catalog records from a reviewed CSV import. See [product entry](commerce-design.md#product-entry).

## Product search

- Show matching products as shoppers type. Let them open a suggested product or press Enter to open the full results page for their query. Keep category browsing available if suggestions fail.
- Offer category, size, and colour filters on the results page. Use the published catalog for filter options. When a shopper selects both a size and a colour, show only products with that combination in stock.
- Load Orama and build the search index when the shopper opens search. Use the published catalog already loaded by the storefront. Match suggestions locally as shoppers type. [Orama JS](https://docs.orama.com/docs/orama-js)

## Bag

- On the product page, show the quantity already in the bag for the selected size and color. Each successful add increases that quantity by one, up to available stock.
- The bag icon opens a quick-view side panel. **View bag** inside the panel opens the dedicated bag page. Both views show the same bag contents.
- Shoppers can change quantities within available stock or remove items from either view. Changes are reflected in both views and in the product page's bag count.
- After removing an item, offer a brief **Undo** that restores the quantity within available stock.
- The bag stays available in the same browser after a reload or after closing and reopening the browser.

## Staff orders

- Staff can open Orders from Products & stock. Orders shows the reference, placed date, total, payment status, and packing status when applicable. Staff can filter for **To pack** and **Ready for pickup**. Late or mismatched payments need review before fulfillment.
- Staff can open an order to see its saved items, delivery address, payment, and fulfillment status. Staff generate the invoice number here, use it to issue the retail invoice in the shop’s billing tool, and record the issue date under **Start packing**. Nuverel uses those details to book the shipment. Staff can mark a booked parcel as packed and check late-payment refunds from the same order detail.
- **Review cancellations** shows unresolved shipment cancellations and cancelled orders whose refunds need attention.

## Guest orders

- Shoppers can save a confirmed order from the checkout browser with a code sent to the delivery phone or optional email. Checkout requires no code. Use a single field for the phone number or email. Send phone codes over WhatsApp and email codes by email. Return to **My Orders** using that contact or a saved passkey.
- **My Orders** shows all open orders and orders closed in the last 90 days, including order details and available tracking. Shoppers can contact support for older closed orders. See the [guest order access design](commerce-design.md#guest-order-access).
- A signed-in shopper can cancel their saved COD or prepaid order before packing starts. The store checks any existing shipment first and shows refund progress for captured prepaid payments. See the [cancellation design](commerce-design.md#order-cancellation).

## Returns

- Shoppers request a return in **My Orders** for selected items and quantities from a delivered order. Show confirmation and status there. Shoppers who want a replacement can return the item and place a new order.
- Staff review requests from **Orders**. After approval, staff book the reverse pickup in Nuverel once the carrier integration is verified. Staff confirm receipt and inspect items before refunding. Use Razorpay for prepaid refunds and record manual COD refunds in Nuverel. See the [return design](commerce-design.md#order-returns).

Define each area as it comes up. See the [roadmap](roadmap.md) for build order and open questions.

Use Trenzura's catalog, product pages, checkout, order tracking, and store admin as prompts when defining launch behavior.

The first mock product has zero stock in M and positive stock in L. The shopper sees M as sold out and can select L.
