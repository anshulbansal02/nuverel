# Commerce data design

[Launch scope](launch-scope.md) records the shopper requirements. The [initial schema](../migrations/0001_initial_schema.sql) defines the database for a new environment. Use it on an empty database. To switch an existing QA environment to this baseline, prepare a separate database and verify its data and bindings before replacing the current binding.

## Ownership

| Where it lives             | Owns                                                                                                                                                                                                                                                                                                                                                                       |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sanity Studio              | Editorial content. Manage collection and category identities, names, and display order here today. Put future homepage stories, editorial images, and campaign copy here.                                                                                                                                                                                                  |
| Nuverel admin backed by D1 | Commerce records and rules. Products, product descriptions and gallery metadata, category assignments, variants, prices, stock, coupons, delivery coverage and charges, orders, payments, shipments, and returns belong in D1. The admin is the staff interface for these workflows. Delivery settings currently use D1 configuration until the admin editor is available. |
| Storefront code            | Page composition, design tokens, validation, and interface messages such as button labels, checkout errors, and accessibility text. Keep the public brand and locale in the storefront configuration.                                                                                                                                                                      |
| Deployment configuration   | Environment settings, provider credentials, and infrastructure bindings. Keep secrets in the configured secret store.                                                                                                                                                                                                                                                      |

Give each value one editable home. If a page shows a price, stock status, coupon condition, delivery charge, or free-delivery minimum, render it from the same D1 rule checkout uses. Editorial content can reference commerce records by stable ID. Keep exact purchase conditions out of CMS copy that would need to be updated by hand when a rule changes.

Sanity supplies the stable category ID and its presentation. Staff assign products to that ID in Nuverel admin. Renaming or reordering the category in Studio preserves its assignments. Check the ID on assignment and move products to another category before retiring it.

R2 stores product media files. D1 owns their product assignment, alt text, and gallery order. The payment provider processes payments and supplies verified status. D1 keeps the order amounts and provider references. The browser stores the bag's variant IDs and quantities, which checkout validates against D1.

Keep catalog source selection at the server boundary and return only the data each storefront route needs.

## Catalog and stock

Like Shopify, a variant represents a specific purchasable combination of options, with its own SKU. Nuverel models size and color directly and starts with one sellable stock count per SKU. Shopify also tracks inventory by location. Add a location table and move counts into inventory rows if Nuverel starts stocking the same SKU at multiple locations. [Shopify product model](https://shopify.dev/docs/apps/build/product-merchandising/products-and-collections) · [Shopify inventory model](https://shopify.dev/docs/api/admin-graphql/latest/objects/inventoryitem)

| Table                      | One row per                     | Fields and invariants                                                                                                                                                                                         |
| -------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `products`                 | Product style                   | Stable ID, unique public slug, name, description, category ID, base price in integer INR paise, and publication status. Draft and archived styles stay available to staff.                                    |
| `product_colors`           | Color offered for a style       | Product foreign key, stable color ID, color code unique within the style, label, active status, display order, and an optional price override in paise. Color labels can change without changing variant IDs. |
| `product_variants`         | Sellable size and color         | Unique SKU, color foreign key, size code, active status, display order, sellable quantity, and stock version. Enforce one row per color and size and a nonnegative integer quantity.                          |
| `product_media`            | Product photo                   | Product foreign key, unique upload ID for safe retries, alt text, and gallery order.                                                                                                                          |
| `product_media_renditions` | Resized copy of a product photo | Photo foreign key, unique width per photo, height, and R2 object key.                                                                                                                                         |

Use the style’s base price for every color by default. Add a color price only when it differs. All sizes of one color share its effective price. Show the selected color’s price before adding to the bag. Keep each selectable size and color on its own variant row, even when sold out. Archive retired items to preserve references. Use primary and foreign keys, unique constraints, and checks for invariants. Index the public slug through its unique constraint and add indexes for the actual category listings and joins. An out-of-stock size stays visible as sold out. An inactive color or size is unavailable for sale regardless of stock. [D1 foreign keys](https://developers.cloudflare.com/d1/sql-api/foreign-keys/) · [D1 indexes](https://developers.cloudflare.com/d1/best-practices/use-indexes/)

### First admin workflow

Staff can edit stock at `/admin/stock`. The server verifies a Cloudflare Access token for the staff application before returning stock data or saving stock. [Access JWT validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)

1. Apply versioned SQL migrations to local and QA D1. Load the existing catalog as QA sample data, preserving stable IDs where possible. When importing real products, map each source style, color, and inventory ID to the equivalent Nuverel record. Initial stock is inserted once. Later catalog imports leave existing stock alone, and staff change it through the private admin.
2. In the private admin, staff select a variant and set the number of units available for new purchases. The server authorizes the write, validates a nonnegative integer, and updates only that variant if its stock version still matches. A conflict shows the latest quantity and asks staff to review the edit.
3. Storefront reads show the saved availability on the next fresh request. A bag can still hold a selection when stock changes. Recheck it at checkout.

Verify one QA change from positive stock to zero and back through the admin and product page. Check that other variants keep their counts, a stale edit preserves the newer value, and an unauthenticated write is denied.

### Product entry

- In **Products & stock**, choose **Add product**. Staff enter a name, URL slug, published category, price in rupees, optional description, and up to 20 size and colour variants with unique SKUs.
- The product, colours, and variants save together in one D1 transaction. New products start as drafts and variants start at zero stock. A duplicate URL slug or SKU rejects the save and keeps the form available for correction.
- In **Products & stock**, choose **Import products** and download the CSV template. Use the category IDs shown in the admin. Upload a UTF-8 CSV up to 256 KB with at most 100 variant rows and 20 variants per product. For each slug, fill in the product details on the first row. Leave those fields blank or repeat them on later variant rows. A blank description on the first row clears it when updating a match.
- Preview the changes before confirming. Create new products as drafts. Skip matches by default. With updates enabled, match products by slug and existing variants by SKU, keeping their IDs, stock, and publication status. Add new variants at zero stock. Resolve any attempt to reassign a SKU or replace a variant's SKU before importing. [Shopify CSV import guide](https://help.shopify.com/en/manual/products/import-export/import-products)
- The server rechecks the preview against current catalog data and applies the file in one D1 transaction. Verify that preview writes nothing, invalid files leave no partial changes, and an update preserves existing stock. [D1 batch transactions](https://developers.cloudflare.com/d1/worker-api/d1-database/)

Verify a two-variant draft through the admin, its absence from the storefront, and rejection of a duplicate SKU without saving any part of that draft.

### Draft product photos

In **Products & stock**, open **Product photos**, choose a draft, and attach a JPEG, PNG, or WebP with an image description. The browser resizes one photo at a time. The server checks staff access, the upload origin, byte limits, and WebP dimensions before writing to private R2. D1 links the saved copies to the draft. An upload ID prevents retries from adding a second photo, and the preview uses the same staff access check.

Verify one upload produces the expected sizes, a repeat of the same upload keeps one gallery entry, and a signed-out request cannot read a preview or upload a file. The gallery uses upload order and shares its photos across colours.

### Product publishing

In **Product photos**, choose a draft with a saved photo and select **Publish product**. The server requires a published category and at least one active size and colour. The storefront then reads the product, its effective colour prices, available sizes, and stock from the catalog database. In environments with a catalog database, a listing needs a published product, an active variant, and a gallery. Local development without the database uses sample data.

The storefront photo route checks publication before delivering a resized copy from private R2. Draft previews require staff access. Verify that the draft page and its storefront photo URL return 404 before publishing, then check the rendered price, photo, and two colour and size combinations with different stock.

### Running the stock workflow

Apply the migration and load sample data using the pinned Node and pnpm versions. Seeding inserts new rows and preserves stock already saved.

```sh
catalog_db_id=00000000-0000-4000-8000-000000000001
pnpm exec cf d1 migrations apply "$catalog_db_id" --local
pnpm exec cf d1 raw "$catalog_db_id" --local --sql "$(node scripts/seed-catalog.ts)"
pnpm dev --mode stock-local
```

Open `http://localhost:3000/admin/stock`. Only the loopback development server in `stock-local` mode allows stock edits without an Access token.

For QA, use its database UUID and run the same migration and seed commands without `--local`. Set `NUVEREL_CATALOG_DB_ID` to that UUID, `CATALOG_ACCESS_ISSUER` to the Cloudflare Access team URL, `CATALOG_ACCESS_AUDIENCE` to the private QA application's audience, and `NUVEREL_MEDIA_BUCKET` to the [private QA bucket](decisions.md#product-media) when running `pnpm deploy:qa`. The QA database stays separate from development and production.

## Delivery quotes

The bag looks up a six-digit Indian PIN code in D1. A row in `delivery_pins` makes the PIN serviceable and points to a `delivery_zones` row that controls COD eligibility. The single `shipping_policies` row owns the flat fee and the free-delivery minimum, both in paise. The same rule applies to prepaid and COD where available.

The lookup accepts only a PIN and returns the policy and eligible payment modes. The bag shows the policy and an estimate before coupons. Checkout confirms the exact fee after discounts, and the order write checks the current fee and eligibility again. Show a fresh review if pricing changes before the order is placed. The lookup has a Cloudflare rate limit of 20 requests per minute per client IP per location, with a shared fallback if the IP is missing. A throttled client receives HTTP 429 and a retry time. [Cloudflare rate limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)

Apply the migrations and run [the delivery fixture](../fixtures/delivery-qa.sql) in local or private QA D1. Check `110001` for COD and prepaid, `560001` for prepaid only, and `999999` for unsupported delivery. The fixture charges ₹100 below ₹499 and waives the fee at or above ₹499 after coupons. Set the production policy and confirm delivery coverage before enabling checkout.

## Checkout and orders

Use `payments` for the launch. Shopify’s order transactions represent distinct operations such as authorizing, capturing, voiding, and refunding. If we need to record separate authorization and capture operations or settle payments in parts, introduce `payment_transactions` under a payment. Webhook receipts remain in `payment_events`. [Shopify order transactions](https://shopify.dev/docs/api/admin-graphql/latest/objects/OrderTransaction)

| Table            | One row per                          | What it records                                                                                                                                                                                          |
| ---------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `orders`         | Checkout accepted by the server      | Unique checkout idempotency key, public order reference, contact and shipping snapshot, payment method, order and fulfillment status, stock allocation state, optional hold expiry, and totals in paise. |
| `order_items`    | Variant on an order                  | Order and variant foreign keys, product name, SKU, size, color, unit price, and quantity at purchase. Product edits leave historic orders intact.                                                        |
| `payments`       | One prepaid payment record per order | The order ID is the primary key. The record stores the provider session, captured payment reference, and payment status. The amount comes from the saved order. COD is recorded on the order itself.     |
| `payment_events` | Verified provider notification       | Unique provider and event ID for deduplication. Store the fields needed for reconciliation.                                                                                                              |
| `refunds`        | Confirmed provider refund            | Payment foreign key, provider payment and refund references, amount, and confirmation time.                                                                                                              |

- Resolve the effective price from the selected variant’s color and product. Reprice and validate every item on the server. Reserve or allocate the whole order atomically in D1. Guard each stock change against insufficient availability and treat a zero-row update as a failed allocation. Ensure any failed line rolls back the entire order and its stock changes. A D1 batch rolls back on statement failure, so the implementation needs an explicit database guard that turns insufficient stock into a failure. [D1 query patterns](https://developers.cloudflare.com/d1/best-practices/query-d1/) · [D1 batch transactions](https://developers.cloudflare.com/d1/worker-api/d1-database/)
- Use one stock hold per prepaid order, with its quantity for each variant recorded in the order items. Subtract held units from sellable quantity when the hold is created. Verified payment changes a held allocation to committed without subtracting again. Expiry or cancellation changes it to released and adds the quantities back in the same transaction. For COD, commit the allocation when the server accepts the order. Changes to sellable quantities also advance the stock version so an older admin edit cannot overwrite them.
- Keep payment calls outside the D1 transaction. Verify webhook authenticity and handle duplicate and out-of-order events through guarded state transitions. Keep pending payment visible until it is confirmed or resolved.
- Track payment separately from fulfillment. The staff list shows COD as due until we add collection reconciliation. A failed prepaid attempt can retry with the same provider session while its hold is valid.
- Apply stock and fulfillment side effects once per order. Before launch, decide how staff record extra captures and refunds while keeping the original payment history.
- Verify a race for the last unit, a multi-item checkout with one unavailable line, duplicate submissions and callbacks, and reservation expiry. Exercise these with isolated QA data and sandbox payment responses.

Before implementing checkout, agree on reservation length, late payment handling, restocking after cancellation or return, COD eligibility, and fulfillment statuses. Keep shopper contact details out of public responses and application logs. Use the same migrations across local, QA, and production with separate databases. [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/)

### First COD checkout in private QA

- Use guest checkout with a name, phone number, and delivery address. Show the item subtotal, shipping fee, and total due at delivery before the shopper selects **Place order**. Use the existing bag and PIN code coverage.
- On submit, validate and limit the request, check the PIN code and COD eligibility again, and read prices and stock from D1. If a price or fee changed, show the updated total for review and preserve the address. If an item sold out, identify the affected item and keep the rest of the bag intact.
- Create the order, record its items and fee, and deduct stock in one database operation. An exact retry with the same submission key returns the original order reference. A changed request cannot overwrite a saved order. Show confirmation only after the write succeeds and keep confirmation details scoped to that checkout.
- Before submitting COD or prepaid checkout, keep the random submission key in session storage for recovery in the same tab. After an interrupted response or reload, use **Check order status** to find the existing order or resume its payment. If the order is still missing, fresh verification can submit using the same key, which prevents duplicates if the original request completes later. Keep delivery details and verification tokens out of browser storage.
- Verify one accepted COD order, one prepaid-only PIN, a price or shipping fee change, a retry after a lost response, and two checkouts competing for the last unit. Confirm that a failed checkout leaves no order or partial stock change.

Confirm COD immediately after the order commits. A D1 batch saves the order and its items. Database triggers check the accepted shipping fee and allocate each item at its accepted price. The order is unpaid. Staff dispatch and payment collection follow later.

Order notifications are a separate feature. Compare email, SMS, and WhatsApp using launch volumes and actual provider costs. Send notifications after the order commits and give failed deliveries their own retry path.

### Razorpay Test Mode

- For local verification, put Razorpay Test Mode credentials in the ignored `.dev.vars.stock-local` file, apply the catalog migrations and delivery fixture, then run `NUVEREL_RAZORPAY_TEST=true pnpm dev --mode stock-local`. Private QA uses Worker secrets for both credentials and the same flag at deployment. Use Razorpay's simulator for a payment at the prepaid-only fixture PIN `560001`. [Test Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/)
- Use Razorpay Standard Checkout as an overlay on the checkout page. Razorpay's hosted fields collect payment details. Nuverel sends the public key, provider order reference, and verified amount to the overlay and receives the signed payment result. Checkout owns the amount, stock hold, and order state. [Razorpay Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/)
- The server-side adapter uses `POST /v1/orders` to create the provider order and `GET /v1/orders?receipt=…` to recover an uncertain creation. Verify the browser callback with Razorpay's checkout signature and confirm a captured payment for the exact order, INR amount, and currency through `GET /v1/orders/{id}/payments`. [Razorpay order API](https://razorpay.com/docs/api/orders/create/) · [Fetch order payments](https://razorpay.com/docs/api/orders/fetch-payments/)
- Private QA holds stock for 15 minutes while the shopper pays. Every five minutes the Worker releases a batch of expired holds in D1, including during provider outages. A capture confirmed after the deadline puts the payment in `review` and releases any remaining hold. Staff must reconcile those payments before fulfillment.
- The Test Mode endpoint is `POST /api/webhooks/razorpay` for `payment.captured`. Verify the signature over the raw request bytes with the separate webhook secret. For a known provider order, save the captured INR amount and event ID in the batch that updates payment state. If the amount differs from the order total, mark the payment `review`, release any pending stock hold, and block fulfillment until staff reconcile it. An already processed event returns success. Failed attempts leave the hold eligible for another payment. [Razorpay webhook verification](https://razorpay.com/docs/webhooks/validate-test/)
- For signed fixture testing, apply the migrations, set `RAZORPAY_TEST_WEBHOOK_SECRET` in the local environment file or QA Worker secrets, and add `NUVEREL_RAZORPAY_WEBHOOKS=true` alongside the Test Mode flag. The QA deployment uses both flags.
- Register the QA host and webhook path in Razorpay Test Mode. Exempt only that exact path in the QA Access application. Cloudflare Access protects the storefront, browser checkout, and staff pages. Keep the signing secret in 1Password and the QA Worker. For rollback, disable that endpoint in Razorpay Test Mode and remove the exact-path override.
- Verify that a sandbox payment completed after checkout closes and before the hold expires appears as paid in Orders. Verify that a late capture stays in review until refund confirmation. Verify live credentials and live delivery before opening prepaid checkout to shoppers.

Staff issue late-payment refunds in the payment dashboard. On the order page, **Check refund status** verifies a processed full refund against the single captured payment and saves its provider reference to `refunds`. Staff see **Refunded** and fulfillment closes. A partial or pending refund, multiple captures, and payment mismatches still need staff review. The check leaves stock alone. [Razorpay payment refunds](https://razorpay.com/docs/api/refunds/fetch-multiple-refund-payment/)

## Guest order access

- Checkout stays guest-only. A shopper can save a confirmed order from the checkout browser for 30 minutes. They enter a code sent to the phone or optional email supplied on that order. The order is saved under the verified contact. Use the same contact when saving another order to see both in **My Orders**. A saved passkey opens the same orders.
- Better Auth manages codes, passkeys and revocable D1 sessions. The storefront owns order access and stores one owner per saved order. It verifies the checkout cookie, the order’s saved contact, and a fresh one-time code before assigning ownership. The claim invalidates the checkout proof for that order atomically. Staff authorization uses the existing Access policy. [Better Auth sessions](https://better-auth.com/docs/concepts/session-management) · [Better Auth passkeys](https://better-auth.com/docs/plugins/passkey)
- The server checks ownership and the history window for the list, detail and tracking. Show all open orders plus orders closed in the last 90 days. Older orders and expired claims go through store support. Keep responses private and leave delivery addresses and contacts out of the shopper read model.

- Keep Better Auth's identity, session, credential and verification tables behind the adapter. `shopper_order_access` owns a checkout proof until the order is claimed, then owns the link to the verified shopper. `shopper_code_requests` binds the active code challenge to the browser. `shopper_code_usage` tracks send limits by channel and UTC day. `shopper_qa_codes` is a private test sink.
- Hosted sessions use secure, host-only HTTP-only cookies and expire after 24 hours without refresh. Sign-out revokes the session in D1. Passkey enrollment requires a session created in the last five minutes and device verification. Code sends and checks use an IP rate limit, a per-destination cooldown, and five guesses per code. A D1 counter limits SMS sends across IPs before delivery is attempted. [Better Auth security](https://better-auth.com/docs/reference/security) · [OWASP code verification guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
- Enable fake delivery only in loopback stock development and private QA. Set `GUEST_AUTH_ORIGIN` to the exact environment origin and `GUEST_AUTH_QA_CONTACTS` to the comma-separated synthetic destinations. Use a separate `GUEST_AUTH_SECRET` in the ignored local environment file or QA Worker secrets. Apply the shared D1 migrations first. Test codes are available only from the private QA D1 database while they are valid. Verify the order claim, code fallback, passkey enrollment and sign-in, expiry, sign-out, and cross-shopper isolation. Production requires a delivery provider and a reviewed spend cap before activation.

### Email code delivery

- Use Resend first. Set `GUEST_AUTH_EMAIL_PROVIDER=resend` and `GUEST_AUTH_EMAIL_FROM` to an address on the verified sending domain. Install a sending-only `GUEST_AUTH_RESEND_API_KEY` as a Worker secret. [Verified domains](https://resend.com/docs/dashboard/domains/introduction) · [Resend send API](https://resend.com/docs/api-reference/emails/send-email)
- Select `GUEST_AUTH_EMAIL_PROVIDER=ses` to use Amazon SES without changing sign-in. Set the same sender address and `GUEST_AUTH_SES_REGION`. Install `GUEST_AUTH_SES_ACCESS_KEY` and `GUEST_AUTH_SES_SECRET` as Worker secrets scoped to `ses:SendEmail` for that sender. Verify the identity and production access in the sending region. [SES access](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html) · [SES IAM](https://docs.aws.amazon.com/ses/latest/dg/control-user-access.html)
- Both adapters are gated to private QA and the configured destination allowlist in this slice. Use only a controlled test inbox when enabling real delivery in QA. With the provider setting unset, QA continues to use its synthetic inbox. Real email codes go directly to the chosen provider. The email channel in `shopper_code_usage` shares one aggregate count per UTC day across both providers and stores no addresses or codes. It allows 50 attempts per day and 1,000 per calendar month. Count each provider attempt in advance. When delivery fails, invalidate that challenge and keep its resend cooldown. Switching the provider is an explicit config change.
- The phone and email field stays the same. The WhatsApp slice will route phone codes through Meta and preserve email delivery and passkeys. Verify an approved authentication template and the billing rate before enabling the phone channel.
- Use React Email for the branded sign-in template and send both HTML and plain text. Keep templates with their owning feature in `src/features/<feature>/emails/`. The build exports the HTML and the Worker inserts the validated code. Resend and SES receive the same message. [React Email CLI](https://react.email/docs/cli)

## Checkout coupons

- D1 owns coupon rules. Each code identifies one offer and is matched case-insensitively. Fixed amounts are stored in paise and percentages in basis points. Use the [QA fixture](../fixtures/coupons-qa.sql) in local or private QA after applying migrations.
- Staff open **Coupons** from **Products & stock** to create offers and pause or resume codes. A blank start activates a code immediately. A chosen end date includes that full day in India time. Pause an offer and create a new code to change its terms. Pausing blocks new checkout uses and preserves existing orders and payment holds.
- Apply the discount to eligible merchandise and require the minimum spend on that merchandise. A colour marked on sale is eligible only when the coupon includes sale items. Check free-delivery eligibility against the merchandise subtotal after discounts.
- Save the applied code and discount on the order and allocate the discount across eligible order lines in whole paise. The generated order total feeds COD, prepaid payment creation and reconciliation, and staff views. Recheck the current coupon, sale eligibility and redemption caps as part of the same D1 batch that allocates stock. Count committed orders and active prepaid reservations against the caps. A released prepaid reservation frees the coupon use, and exact order retries reuse the saved order.
- For buy-X-get-Y, staff select the qualifying variants and can choose a separate group for free items. Store membership by coupon, role and variant. Shoppers add both the paid and free units to the bag. Apply the deal once and make the cheapest available reward units free while leaving the required number of paid units. Use the qualifying group's subtotal before discount for the minimum spend. Allocate the saved discount across the paid and free units in that bundle for later refunds.

## Order cancellation

- Offer one **Cancel order** action in the owned order detail. Both payment methods use the same confirmation and server command. Recheck ownership, eligibility and the current fulfillment state when accepting the request. Add a **Start packing** action that records when work begins. Once staff start packing, direct the shopper to support.
- Record one cancellation per order in `order_cancellations`. It owns the request time, resolution and staff review. Guard the request, the carrier booking claim and packing start with conditional writes to the same database. When cancellation wins, block any new booking and packing. Retries return the recorded outcome.
- Complete immediately when no booking exists or is in flight. While a booked or uncertain shipment is reconciled, keep fulfillment on hold and surface unresolved cases to staff. Once cancellation is safe, close the order and release its allocation in one transaction. Allow committed COD and prepaid allocations to transition to released for a completed cancellation. Restore stock once on that transition. [Delhivery shipment cancellation](https://delhivery-express-api-doc.readme.io/reference/cancel-order-api)
- COD needs no refund before collection. For captured prepaid orders, persist one refund intent in `refunds` before calling Razorpay. Record the provider reference and confirmation on that same refund. Retry with a stable idempotency key and show **Refund pending** until the full refund is confirmed. Capture remains in `payments`, and `payment_events` deduplicates webhooks. Route a capture that arrives after stock is released to payment review for refund reconciliation. [Razorpay normal refunds](https://razorpay.com/docs/api/refunds/create-normal#idempotency)
- Verify both payment methods, a packing race, duplicate requests, an in-flight carrier booking, and a refund response lost after processing. Check that stock returns once, no cancelled order reaches a packing queue, and no duplicate refund is created. Exercise provider calls against staging before enabling the flow in production.

## Shipment booking

- The `shipments` table holds one row per order with its carrier, assigned waybill, booking state, timestamps, and review reason. The staff order page shows the tracking number after confirmation and keeps the order awaiting pickup.
- Automatic staging booking starts at a configured order cutoff. Confirmed COD and captured prepaid orders qualify once their stock is committed. Payment reviews and released holds stay outside the booking flow. Staff-triggered booking and guest cancellation are later workflows.
- Process up to three orders per scheduled run, separately from checkout. Claim each order atomically and persist the assigned waybill before submitting the booking. If the create response is uncertain or the Worker stops, reconcile against carrier tracking using both the waybill and order reference. Unresolved attempts go to staff review. Keep provider response bodies and delivery details out of logs. [Delhivery manifestation API](https://delhivery-express-api-doc.readme.io/reference/order-creation-api) · [Delhivery tracking API](https://one.delhivery.com/developer-portal/document/b2c/detail/order-tracking) · [Workers scheduled handlers](https://developers.cloudflare.com/workers/runtime-apis/handlers/scheduled/)
- To enable booking in private QA, set `DELHIVERY_STAGING_BOOKING=true` and configure `DELHIVERY_STAGING_CLIENT` and `DELHIVERY_STAGING_PICKUP` for the staging account. Set `DELHIVERY_STAGING_BOOK_FROM` to a UTC timestamp with second precision. Set `DELHIVERY_STAGING_PARCEL` to JSON with `weightGrams`, `lengthCm`, `widthCm`, `heightCm`, `description`, and `mode` (`Surface` or `Express`). Install `DELHIVERY_STAGING_TOKEN` as a Worker secret and use synthetic QA orders.
- COD uses the saved order total. Prepaid uses zero collection. Verify the required parcel dimensions, packed weight, invoice reference, and GST and HSN fields with the staging account. Production booking requires actual parcel and invoice data.
- Verify one COD and one prepaid booking with the staging account. Trigger concurrent job runs and simulate a lost carrier response to check for duplicate bookings. Verify that refused and uncertain shipments appear in the staff detail page. Booking and pickup stay separate. [Delhivery staging portal](https://help.delhivery.com/home/docs/client-developer-portal-1)

Staff open **To pack** in Orders and mark a booked parcel as packed after attaching its label. The server rechecks that COD is confirmed or prepaid payment has cleared, and saves the first packing timestamp. Parcels move to **Ready for pickup**. Orders that go into payment review drop out of both views. Pickup scheduling is a separate step.

### Delhivery staging contract

- The Developer Portal accepted one synthetic COD and one synthetic prepaid shipment with preallocated waybills. The response confirmed the saved collection amount for COD and zero collection for prepaid. After submitting the same payload again, the tracking API still returned one manifested shipment per waybill.
- Treat booking as confirmed only when Delhivery reports success for the matching package. The portal showed HTTP 200 for both rejected bookings and repeated waybills, and the duplicate response still included a nonzero `package_count`. For a duplicate or uncertain result, look up the saved waybill and verify that the carrier's order reference matches before marking the shipment booked. [Delhivery manifestation API](https://delhivery-express-api-doc.readme.io/reference/order-creation-api) · [Delhivery tracking API](https://one.delhivery.com/developer-portal/document/b2c/detail/order-tracking)
- The Developer Portal uses its signed-in session to run tests. A Worker needs a separate staging API token from the Delhivery account contact. Keep it separate from the live token. [Delhivery Developer Portal FAQ](https://one.delhivery.com/developer-portal/document/b2c/detail/faq)

## Seller settings

- Staff open **Seller settings** from **Orders** and save the legal seller name, GSTIN and registered address. Delhivery One's Company Details can supply the values. D1 stores one active record in `seller_settings` for commerce workflows. Protect the form and its server actions with staff access and keep responses private. [Delhivery company details](https://help.delhivery.com/docs/profile)
- Check required values and GSTIN format when saving. Reject stale saves to keep a newer staff edit. Keep real seller details in the database.
- Invoice issuance will snapshot these settings alongside the confirmed order amounts. A reprint will use the saved invoice. Retail checkout keeps its existing fields. Registration type, tax rules, document timing and corrections are part of invoice issuance.
