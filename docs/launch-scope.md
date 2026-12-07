# Launch scope

| Area                       | Status                                                                              |
| -------------------------- | ----------------------------------------------------------------------------------- |
| Products                   | Clothing and fashion items for men and women. Specific launch categories are open.  |
| Inventory                  | Track stock independently for each product's size and color combination.            |
| Shipping region            | India only at launch.                                                               |
| Payment options            | Prepaid payment and cash on delivery (COD) at launch.                               |
| Order and fulfillment flow | Open                                                                                |
| Add to bag                 | After a successful add, keep the shopper on the product page and show confirmation. |

## Bag

- On the product page, show the quantity already in the bag for the selected size and color. Each successful add increases that quantity by one, up to available stock.
- The bag icon opens a quick-view side panel. **View bag** inside the panel opens the dedicated bag page. Both views show the same bag contents.
- Shoppers can change quantities within available stock or remove items from either view. Changes are reflected in both views and in the product page's bag count.
- After removing an item, offer a brief **Undo** that restores the quantity within available stock.
- The bag stays available in the same browser after a reload or after closing and reopening the browser.

Define each area as it comes up. See the [roadmap](roadmap.md) for build order and open questions.

Use Trenzura's catalog, product pages, checkout, order tracking, and store admin as prompts when defining launch behavior.

The first mock product has zero stock in M and positive stock in L. The shopper sees M as sold out and can select L.
