# Prototype Instructions

## Fulfilment messages ride the outbox that already exists (13 November 2026)

Four new event types -- `tracking_assigned`, `order_out_for_delivery`,
`order_delivery_failed`, `order_delayed` -- go through `queue_notification` and
`NotificationEvent` like every other message. No second notification service.
**Email works with no extra configuration.** WhatsApp needs a Meta-approved
template per type (`WHATSAPP_TEMPLATE_<TYPE>`); without one the event queues and
waits, exactly as the existing types do.

The outbox's unique constraint on (order, event_type, channel) means **two
boxes on the same van is one piece of news**. Movement in transit tells nobody:
every hop would be noise, and the customer did not ask for a diary. A tracking
number corrected after a typo raises nothing -- that is the shop fixing its own
records.

A **delay is the absence of an event**, so nothing can raise it from the
inside. `manage.py flag_late_deliveries` sweeps for parcels past their promised
date; it reports by default and only messages with `--queue`, because a new
shop wants to know how many it would tell before telling them.

### A parcel may leave before its number is typed in

An order is not shipped without a tracking number -- that rule predates this
module and the warehouse relies on it. But a box physically goes out before the
paperwork catches up, so **the parcel moves and the order waits**; `set_tracking`
brings the order up to date when the number arrives. Marking a parcel shipped
with no number used to raise a validation error and fail the whole dispatch.

## Delivery reports count two different things (13 November 2026)

Parcels are counted by **when they were packed**, because that is when the work
happened and what a warehouse week is measured by. Money is counted on **paid
orders placed in the window**, because an unpaid order has collected nothing
and counting it would flatter the figure. The two populations are deliberately
not the same set.

No average invents data. Time to arrive is measured only over parcels that
actually arrived and carry both timestamps; courier cost only over parcels
whose bill has been entered. **Both report how many parcels they rest on**, so
a figure drawn from three parcels cannot be mistaken for the month, and an
unbilled parcel is never counted as free. The difference between charged and
billed says plainly when it is incomplete.

`Shipment.cost_paise` is what the courier charged the shop, typed in from their
bill. Null means nobody has entered it yet, which the report states rather than
treating as zero.

Cash on delivery is absent from these reports, as it is from the rest of the
shop.

## Parcels move on their own (13 November 2026)

A `Shipment` is kept apart from `Order.status` deliberately. That field defines
which orders hold committed stock (`Order.UNFULFILLED_STATUSES`), so folding
eight courier states into it would put every inventory figure in the shop at
the mercy of a tracking update.

The order follows at **two points only**: it becomes Shipped when every line is
on its way, and Delivered when every parcel has arrived. Everything between is
the courier's business and changes nothing about stock. A **failed delivery
moves the order nowhere** -- it is usually re-attempted, and changing the order
would take it out of the fulfilment queue exactly when somebody needs it.

An order may hold several parcels; `ShipmentItem` records which lines went in
which box, and a parcel **returned to origin gives its contents back** to be
sent again. A parcel's status moves only through a `ShipmentTrackingEvent`, and
the serializer makes `status` read-only so the history can never be bypassed.
Events are append-only: a courier that reports delivered and then corrects
itself leaves both entries, because the question staff ask later is what we
were told and when.

`ShippingCarrier` is a record, not an integration. **No credential is stored**:
`credentials_env` holds the *name* of an environment variable and the
serializer refuses anything that looks like a pasted key, so a secret cannot
reach the admin page through a field somebody forgot to exclude. "Test
connection" says plainly that nothing is connected rather than showing a green
tick the owner only disbelieves when a real booking fails.

The old `ship_manually` screen still works and now records a parcel beside the
flat `courier`/`tracking_number` fields the account page and invoices read, so
one dispatch leaves one history whichever screen did it. None of this is
customer-facing: the owner does not want shoppers tracking orders.

## Delivery dates are counted in working days (13 November 2026)

`store/calendar.py` works out when an order actually arrives. A shop does not
work in elapsed days: it opens Monday to Saturday, shuts on holidays, and stops
collecting at a cutoff. "Three to five days" therefore answers a different
question from "which date", and the date is what a customer plans around.

A `DeliveryEstimateRule` holds processing days, a transit window, a cutoff time
and the weekdays the shop is open. A rule naming a zone overrides the general
one for that zone alone. `DeliveryHoliday` is one shared list, not a copy per
rule, because a public holiday shuts the whole shop and parallel lists are how
one of them ends up promising delivery on Diwali.

Weekends and holidays are **stepped over, not counted**. Past the cutoff
counting starts tomorrow, which is what makes "order before 2pm" mean
anything. Dates are worked out in the shop's timezone, not the server's and not
the shopper's. `working_days` saved empty means "not configured" and falls back
to Monday-Saturday, because a rule with no open day would promise a date that
never comes; the editor refuses to save it that way.

**No rule means no date**, not a guess: the checkout falls back to the day
counts, and an order placed then simply has no promised date. An order keeps
`estimated_dispatch_date` and `estimated_delivery_date` as real dates, because
"3 to 6 days" cannot be checked against afterwards.

`ShippingPackage` holds the boxes the shop owns, in whole centimetres and grams
to match `Variant`. A box needs all three sides; an envelope does not.

## Collection and local delivery (13 November 2026)

A **StoreLocation** is a real place the shop keeps stock. One model for both a
pickup counter and a dispatch origin, because they are the same thing seen from
different ends and two would have the owner typing one address twice.

Neither collection nor local delivery is a shipment. Nothing is handed to a
courier, so **both sit outside profiles, zones and rates entirely** and are
offered beside posting as their own answers. That is the point of having them:
a basket no courier will carry can still be collected, and the checkout says
so rather than refusing the order.

Local delivery eligibility is decided by the **pincode list**. `radius` is
recorded because the owner thinks in kilometres from the shop, but **nothing
measures distance** -- there is no geocoding service configured. Switching
local delivery on with a radius and no pincodes is refused by the serializer,
because it would look like a working rule while serving nobody.

The server decides what each mode costs, again, when the order is placed. A
mode the shopper was not offered -- collection from a counter since closed, a
local round outside its area or under its minimum -- is refused rather than
honoured. `Order.delivery_mode` records which way it went, and
`pickup_location_name` is copied as text so closing a counter cannot blank out
where an old order said to go.

A location that orders were collected from cannot be deleted. Switch it off and
it stops being offered.

## Checkout prices delivery from the shipping module (13 November 2026)

`checkout/quote/` now answers with `deliverable`, `shipping_parcels`,
`shipping_method`, `shipping_zone` and an estimated day range, and the bag and
the checkout both read it. An address no rate covers is **refused at step one**,
where the address that caused it can be corrected, rather than at a Place order
button two steps later. The bag estimator says the same thing in its own words
and drops back to "Calculated at checkout" rather than showing the last price
it knew.

An order **keeps what it was charged and promised** as plain text:
`shipping_method`, `shipping_zone_name`, `estimated_min_days` and
`estimated_max_days`, beside the `shipping_paise` that was already frozen.
Snapshots, not a foreign key, so renaming, repricing or deleting a rate next
month cannot rewrite an old receipt.

The charge is taken again from the rates under lock when the order is placed,
so a figure posted by the browser is ignored and a rate that moved between
quoting and confirming is honoured at its later value. An order spanning
profiles records each parcel, and the estimate given is the **slowest** of
them, because the order is complete when its last parcel lands.

A customer-facing choice between service levels (Standard against Express) is
**not** built. Rates do not yet distinguish a pricing band from a service
option, and offering the list as a picker would let a shopper select a cheap
flat rate over the weight band meant to carry the parcel.

## Shipping profiles govern products (13 November 2026)

A **profile** owns a set of zones and rates, and the products those rules
govern. `ShippingProfileProduct` is a one-to-one on the product, so a product
cannot sit in two profiles and have two prices with no rule to choose between
them -- the database refuses it rather than leaving checkout to guess.

Only a product that has been moved needs a row. The **default profile owns
everything by absence**, so a shop with one profile keeps an empty table
however large the catalogue, and the default's product list is read as the
complement rather than stored.

A basket spanning profiles is **two parcels and the charges add up**; within a
profile the dearest eligible rate still carries that parcel, and each group
clears its own free-shipping threshold on its own subtotal. If any one profile
has no rate for the address the **whole order is refused** -- shipping half a
basket and dropping the rest is not an answer. A product in a profile that has
been switched off is refused for the same reason, rather than quietly falling
back to the default and charging the wrong price.

Variant-level assignment from the original brief is not built. Products are
the unit here, and a half-finished variant override would be worse than none.

## Delivery is priced from zones (13 November 2026)

The old pricing is gone at the owner's instruction: the flat and home-state
rates and the free-shipping threshold on StoreSettings, the per-category rates
on Category, and the `ShippingWeightRate` table. Migration `0075` drops them
and **deletes the figures that were in them**; the owner chose a clean slate
over carrying the old rates across.

Delivery is now priced by `store/shipping.py` and nowhere else, so the admin
and checkout cannot disagree. A **profile** owns **zones**; a zone names the
states and pincodes it reaches, or is the **fallback** that takes everywhere
else, including a basket quoted before the shopper has chosen a state. A zone's
**rates** say what it costs, each with order-value and weight windows and an
optional category scope.

One parcel carries one rate, and it is the **dearest** the basket qualifies
for. Charging the cheapest would let a flat rate quietly cancel every weight
band above it.

**A zone with no rate cannot be delivered to.** The quote returns
`deliverable: false` and checkout refuses the order rather than shipping it
free, because a missing rate means no price has been decided. The admin shows
a banner saying so. `PincodeServiceability` holds exceptions only -- a pincode
not listed is delivered to normally.

`home_state` stays on StoreSettings as a plain fact about the shop and no
longer prices anything.

## Subcategories choose their own place in the menu (13 November 2026)

"Show in navigation" now decides whether a **subcategory** appears under its
parent, exactly as it already decided whether a range appeared in the bar. The
storefront used to build a dropdown from every child record it could find and
never read the flag on them, so the admin tick did nothing on a child and a
subcategory could not be taken down.

A child record can therefore exist purely to keep an old
`/shop?category=...&brand=...` link resolving without also standing in the
menu. **Spare Parts** is the first of these: its Bambu Lab child is unticked,
so Spare Parts has no dropdown while that link still returns its products.

Migration `0073` ticked every subcategory standing in the menu at the time,
except Spare Parts', so the change did not empty the shop's dropdowns. New
subcategories start unticked, so tick "Show in navigation" to put one in the
menu.

## Reserved products are paid by hand (13 November 2026)

A product can be ticked **Reserve** in the admin product editor, beside the
Pre-order badge. A reserved product is held for the customer and the money is
collected by hand, so any basket holding one is offered **Pay later only** --
online payment is withdrawn from checkout entirely rather than shown greyed
out, and placing an online order for it is refused by the server.

Pre-order and Reserve are separate ticks and compose. Either one on its own
puts the basket on Pay later, and the quote reports them apart --
`manual_required` for pre-order, `reserve_required` for reserve -- because the
checkout words them differently and only Reserve also sells ahead of the
stock.

Ticking Reserve is itself the decision to collect that product by hand, so
pay-later is offered for it even where `StoreSettings.manual_payment_enabled`
is off for the rest of the shop. Without that a reserved product could not be
bought at all. The rule is carried by the product, not by a store-wide switch.

Reserve is read off the requested products before the cart is priced, so a
basket that cannot be priced -- a line that has since sold out -- still fails
on the payment method first, as it always did.

A reserved product is **never shown as sold out** and can be ordered with no
stock on hand: it is ordered ahead of the stock rather than out of it, so the
oversell guard is lifted for it alone. Everything the storefront asks --
the Sold out badge, the card button, the detail page line, the variant
swatches, Add to bag -- reads the one `in_stock` flag the API publishes, so
suppressing it there covers every surface. `Variant.available` floors at zero,
so the extra commitment shows as committed units and never a negative count.
This is the deliberate difference from Pre-order, which is a badge only and
keeps stock limits. Unreserved products are refused when sold out, as before.

A reserved product wears an orange **Reserve** badge in place of Sold out, on
the card and on its page, and its button reads "Reserve this item". Reserve
outranks Pre-order where both are ticked: it changes how the thing is paid for
and lifts the stock limit, so it is the louder promise. The stock line reads
"Available to reserve" rather than "In stock", which would overstate what is
actually on the shelf.

## Cash on delivery folded into manual payment (26 October 2026)

The owner removed cash on delivery. There is one offline method now, "Manual
payment", covering every rupee collected outside the store: a bank transfer, a
UPI collection, or cash. Checkout offers Online or Pay later; the COD option,
the `cod_enabled` store setting and the per-pincode `cod_allowed` flag are all
gone, and so is the `cod_due` payment status.

Nothing is fulfilled until the money is recorded. COD was the one method that
shipped unpaid, and folding it in retired that exception deliberately: staff
record the bank, UPI or cash reference on the order with
`record-manual-payment`, and only then can it be packed or shipped. The
separate `collect_cod` staff endpoint and its button are gone, because that one
reference-free shortcut was the thing that let goods leave unpaid. Bulk capture
skips manual orders for the same reason — it will not invent a reference.

Migration `0065` rewrote every existing `cod` order to `manual` and every
`cod_due` status to `pending`. Its reverse is best-effort only: it cannot tell a
converted order from one placed as manual afterwards.

## Admin save feedback (5 October 2026)

Show a brief, accessible popup after a successful admin save or other write action. Do not show success for failed requests, sign-in, or sign-out. Keep inline form feedback for details and use the shared admin request flow for consistent popup feedback across pages.

## Shipping provider decision (5 October 2026)

The owner does not use iCarry. Staff enter the chosen courier and its tracking number when dispatching an order. Keep iCarry credentials, API actions, and provider-specific fields out of active code and configuration. Historical migrations remain part of the database upgrade path.

## Admin category dropdown direction (4 October 2026)

Category and product editor dropdowns should open below their field, including on smaller screens. Use a scrollable menu for long category lists rather than a browser-native select popup that may flip upward.

## Existing storefront subcategories in admin (4 October 2026)

The existing brand/material entries under storefront category navigation are editable child Category records in admin. Keep each child's `brand_filter` so its old `/shop?category=...&brand=...` link keeps working. The migration seeds these children from active catalogue products without changing `Product.category_ref`, which also affects shipping rates. New child categories without a brand filter use their own category page.

## Storefront filter menus (4 October 2026)

On the shop page, Price and Sort dropdowns must be mutually exclusive. Opening one closes the other; Escape and clicking outside close the open menu.

## Admin subcategories (4 October 2026)

Keep subcategories manageable from their parent category editor and the category list. A new child must start with its parent selected. Show the child count in the list, exclude descendants from an edited category's parent choices, and show parent names when selecting a product category.

## Optional product colour (4 October 2026)

The admin product form must allow products without a colour name or swatch. Show the swatch editor only when a colour name is entered, and clear the swatch when the colour name is removed.

## Storefront navigation hover (4 October 2026)

Do not draw an orange underline under storefront navigation links on hover. Use orange text for hover, keyboard focus and the current page instead.

## Product listing filter decision (4 October 2026)

Remove the visible Brand/All brands filter from every storefront product listing. Keep brand links from the home page working through their URL parameter, so a customer who selects a brand tile still sees those products. Price and Sort filters remain visible.

## Storefront strip, catalogue and staff session (4 October 2026)

Keep the offer strip orange, with a continuous leftward text marquee and soft fades at both edges. The opening words should be visible when the strip first appears; pause it on hover or focus and retain a manual pause control. On All products, show Brand, Price and Sort menus below their controls, limit brands to the selected category, and paginate products. Deduplicate simultaneous public reads and keep successful public catalogue/content responses briefly in session storage. Never put staff or customer data or passwords in that cache. Staff sessions end after 30 minutes; clear transient client state on lock or sign-out and retain only the username for the next sign-in. Let the browser password manager handle password autofill.

The offer strip belongs above the storefront header on every page. Use the storefront orange for active admin controls and action boxes. Admin index pages share a single outlined search style with a leading search icon, clear affordance and orange Search action where submission is required.

## Offer strip artwork (3 October 2026)

The Offer strip above the hero is text only. Its admin editor must not ask for an image, and the backend must accept an offer banner without uploaded artwork or an image URL. Hero and promotional banners still require artwork.

## Order tracking and mobile Orders (3 October 2026)

The owner does not want customer order tracking. Keep the old `/track-order` route absent and do not show courier tracking links or a progress rail in the customer account. Keep staff shipment details for fulfilment. At phone widths, the admin Orders views wrap into a grid and order rows appear as cards with number, customer, total and statuses visible without horizontal scrolling.

## Admin content reset (30 September 2026)

The owner removed the current Content group, including Banners and Store pages, from the staff dashboard while preparing a new plan. Keep those screens and their old frontend components out of the admin until the replacement plan is supplied. Existing storefront content and backend data remain in place.

Run the local server yourself and open the preview in the browser available to this environment. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

Build app UI in `src/`. Keep `.openai/hosting.json`, `worker/index.js`, `scripts/prepare-sites-build.mjs`, and `tests/sites-worker.test.mjs` intact so the same local prototype can be handed to Sites. Before a Sites handoff, run `npm run build` and `npm run test:sites`; the build must leave `dist/client/index.html`, `dist/server/index.js`, and `dist/.openai/hosting.json`.

## Yuvii visual decision (21 September 2026)

The approved target is design 2 adapted to desktop and mobile: a pale-sage seamless fashion hero with an adult woman on the left, an adult man on the right, the centered condensed headline “GOOD FITS. GREAT DAYS.” and a burgundy “Shop the collection” button. Follow it with “Find your fit” Men/Women/Kids photo tiles and a restrained New Arrivals row. The desktop target is the generated image `exec-9acd9295-01c9-440c-8fa4-3447de2cd020.png` from the design conversation; the mobile target is `exec-821405db-4748-4336-9328-7554d17399d7.png`. Bewakoof’s wide campaign composition and UNIQLO’s category clarity are references, not assets to copy. Sample imagery and products must be explicitly marked as a preview until actual inventory content is supplied.

## Homepage refinement (21 September 2026)

Keep New Arrivals as a normal, compact, uniform product-card grid on desktop and mobile. Avoid the previous horizontal-card treatment and tall stretched images. Add useful homepage discovery sections after the product row while preserving the approved hero and department tiles. The everyday edit and kids spotlight are the current direction.

Keep the Men/Women/Kids cards on the Collections page similarly compact; avoid tall portrait tiles, especially on mobile.
Use the same compact product-image height on department/shop listing cards as on the homepage New Arrivals cards.

## Expanded home direction (21 September 2026)

The homepage has eight discovery sections: a three-slide hero carousel, Men/Women/Kids tiles, New Arrivals, shop by piece, an editorial edit, more product picks, kids feature, and Yuvii brand story. Keep the tone premium and restrained using sage, burgundy, warm neutrals and clear typography. The carousel must support previous/next and slide selection, pause on hover/focus, and respect reduced motion. Added products and remote styling images are preview content until verified inventory assets arrive. Hosting remains a later discussion per the user.

## Checkout decision (21 September 2026)

**Superseded on 30 September 2026: ordering now requires a Google sign-in. See
"Sign-in is required to order" at the end of this file.** The original decision
follows, for the reasoning it records.

Customers must be able to order as guests; no account or sign-in is required. The current frontend preview may collect details for an on-page review, but it must not claim to place an order or charge a customer until the Django checkout and payment/COD processing are connected.

The guest checkout is a three-step flow: delivery address, a dedicated payment-method page, and order review. Payment choices include UPI, card, net banking, and cash on delivery as preview preferences. Never collect card numbers, UPI credentials, or claim that a payment/order completed before the backend and payment provider are integrated.

Guest checkout must not ask for an email address. Collect a mobile number for order contact and require exactly six numeric digits for the delivery PIN code.

## Nationwide delivery and providers (22 September 2026)

Yuvii accepts delivery addresses across India. Keep a six-digit PIN code in checkout addresses, but do not require staff to maintain a serviceable-PIN allowlist. Use one store-wide shipping fee with an optional free-shipping threshold. Razorpay is the chosen provider for online payments; integrations must not be presented as active before they are connected and tested. The shipping provider decision above supersedes the original iCarry plan.


## Admin dashboard direction (24 September 2026)

The staff dashboard at `/staff` follows Shopify admin conventions and must stay visually restrained: a near-monochrome surface, no decorative colour, and colour reserved for status badges and alerts only. Use the system sans stack, not Georgia; render figures with tabular numerals and semibold weight. `src/admin-theme.css` is the theme layer and loads after `admin.css`; add visual changes there rather than reworking the older rules.

Sidebar order is Home, Orders (Payments, Returns, Shipments), Products (Collections, Inventory, Categories), Customers, Discounts, Content (Store pages), Shipping and delivery, Settings. Orders and Products are collapsible dropdowns in the side nav (decision of 26 September 2026, replacing the earlier rule that Collections and Inventory must always stay visible): a group opens when you are on one of its screens, and its caret opens or shuts it without navigating. Each screen shows one page header: managers that render their own header are listed in `ownHeader` in `AdminApp.tsx`, which suppresses the shell heading for them.

Delivery rates are edited only on the Shipping and delivery page, not in Settings. The store charges a home-state rate (Tamil Nadu by default) and a rest-of-India rate, matched by the state name on the delivery address. An empty home-state rate means the rest-of-India rate applies everywhere; an explicit 0 is deliberate free delivery in that state.

## Admin form fields and Home page (24 September 2026)

Admin text fields follow Shopify's field treatment, defined once in `src/admin-theme.css`: white background, a visible 1px `--adm-field-border` (#8a8a8a) border, 8px radius, a hairline inset shadow, 36px minimum height, and a two-pixel dark focus ring rather than a coloured one. Labels sit above the field at 13px medium in sentence case. Selects draw their own chevron so they match. Composed fields such as the currency input draw the border on the wrapper, so the inner input must clear its own border at matching specificity.

The Home page carries no greeting banner and no card eyebrow labels; the shell heading titles the page and a single right-aligned "Showing" control sets the reporting period. Card headings are 15px semibold, table headers sentence case, and every figure uses tabular numerals. Keep status keys capitalised in the markup rather than with `text-transform: capitalize`, which turns phrases like "Out of stock" into "Out Of Stock".

## Admin typeface, card scale and charts (24 September 2026)

The admin uses Inter, loaded at the top of `src/admin-theme.css`, with tabular figures (`tnum`) so numbers align in columns. The storefront keeps DM Sans and Barlow Condensed; the two type systems are deliberately separate.

Home uses a compact card scale: 12–14px card padding, 20px figures, 13.5px card headings, 10px grid gaps. Every metric card on Home carries the same white treatment — the Total sales card is not filled or inverted, and emphasis comes from the figure alone. The stat cards must not carry a `min-height`, which pads them out with empty space. Every module page title is 21px semibold to match the shell heading, and the uppercase eyebrows above those titles are hidden. Table headers are sentence case in the markup, with initialisms such as SKU, COD, UPI and PIN left upright.

The revenue chart is a monotone cubic curve with a light wash beneath it, dashed gridlines, an axis rounded up to a readable step, and short-form dates with a peak-day callout. Monotone interpolation is used because it never overshoots the data, which a plain smoothing curve would do around zero-sale days.

## Home metric cards drive the chart (24 September 2026)

The four figures on Home are tabs, not static cards. Selecting one plots its daily series in the card below and changes that card's heading, axis and peak callout: Total sales plots `revenue_chart`, while Orders, Customers and Products plot `activity_chart` from the staff dashboard endpoint. Selection is shown with a dark border and a top rule, never a fill or a colour.

Orders and customers are counted on the day the order was placed, matching their headline figures, and customers are distinct mobile numbers so one guest ordering twice in a day counts once. Money axes round up to a readable step; count axes round up to an even whole number, because a "1.5 orders" gridline is meaningless.

Home follows Shopify's task-oriented flow: current metrics lead into action cards for fulfilment, unpaid orders, active returns and low stock. Order task cards open the matching Orders view, and their counts exclude cancelled or archived orders where appropriate. Keep recent sales activity accessible below the tasks.

## Orders list (24 September 2026)

The orders table is Order, Date, Customer, Total, Payment, Fulfilment, Items, with a tick box per row and a select-all in the header. Selecting rows reveals a bar carrying Print, Mark as and Capture payments. Mark as offers In progress, Ready to ship and On hold, which map to `processing`, `packed` and `on_hold`. "Fulfilled" means shipped, with a tracking number. Fulfilment is read from the order's stage through the `FULFILMENT` map rather than stored separately.

Bulk actions always report what did not happen and why, per order, rather than claiming a clean sweep. Selections are dropped when the page or filter changes so a stale tick cannot act on an order that is no longer visible.

The Orders page uses task views for All, Unfulfilled, Unpaid, Open, Archived and Returns. Its detail view keeps payment review, fulfilment, returns, internal notes and recorded milestones together. Archived orders remain accessible and can be reopened.

Payments is a top-level admin page, outside the Orders dropdown. It shows Razorpay connection status and payment orders with status, method and search filters. COD due totals exclude cancelled orders; provider actions use Razorpay and order payment details rather than presenting unsupported Shopify payout balances.

## Staff permissions (24 September 2026)

Settings carries a Users and permissions panel, shown only to accounts with `staff.manage`. The permission list and roles are fetched from `staff/permissions/` rather than duplicated in the client, so the screen always matches what the server enforces. Picking a role fills the ticks in; hand-editing them flips the role to Custom, which is stated rather than hidden.

Nav entries declare the permission that opens them via `need`, and `visibleNav()` hides what the account cannot use. If the current section is not reachable, the admin lands on the first section that is, rather than showing an empty page. Hiding UI is a courtesy, not the control — the server refuses the request regardless.

## Image fields (24 September 2026)

Every picture in the admin is chosen from the staff member's computer through `AdminImageField`; do not reintroduce image URL text boxes. The component uploads the file immediately, keeps the returned URL in the form's existing `image_url` field, and shows the thumbnail with Replace and Remove. It posts multipart directly rather than through the JSON `api` helper, and carries the CSRF token itself.

`AdminModules.tsx` now holds only `SettingsDetails`. Its other six exports were never mounted and were removed on 24 September 2026, along with the CSS rules that only they used.

## Re-platformed to 3D Evolution (24 September 2026)

The storefront is now 3D Evolution — 3D printers, resin, filament and maker supplies — rebuilt from the owner's Shopify site at 3devolution.in. Everything above this entry describing Yuvii clothing (the sage-and-burgundy palette, "Good fits. Great days.", Find your fit, size pickers, the eight clothing sections) is superseded and describes a store that no longer exists.

The homepage follows the source's own order: hero, Browse our latest products, Shop by category, Hot selling, Shop by brand, the TinkerX feature, then sections added on request — Printers under ₹50,000, Filament shop, Why buy from 3D Evolution, and a Before you buy FAQ.

Type is Archivo for headings and DM Sans for body; Inter was rejected as too generic for a shopfront. The palette is near-black ink, white and a single electric blue accent, chosen here rather than sampled — the source site exposes no brand hex values, so confirm against their brand before launch.

`styles.css` still holds the old clothing rules and its class names overlap the new ones. `storefront.css` loads after it and restates what it must win; when a new section looks wrong, check for an older rule of the same name before adding CSS. The old `.hero-copy` in particular is absolutely positioned and flex-centred.

Products carry `category` and `brand`, never a department, and variants carry `option_one`/`option_two` rather than size and colour. A bag line references a product and its chosen option.

## Brand: logo, palette and contact (24 September 2026)

The storefront carries the shop's own logo, copied to `public/3d-evolution-logo.jpg` from their Shopify CDN. It is a JPEG drawn on solid black — a red "D" enclosing a white "3", then EVOLUTION in white — so the header is black and the footer sets it on a black tile. Do not place it on a light background.

The palette is taken from that logo rather than invented: `--red` #f0431e is the mark's own colour, used for fills and the hero call to action. Link and small text use `--accent` #c3330f, which reaches 5.5:1 on white where the logo red manages only 3.8:1 and would fail. Black is #0b0b0b. Nothing else carries colour.

Contact details are the ones the shop publishes in its privacy policy: 3devolution.in@gmail.com and 11L Saint Thomas Road, Palayamkottai, Tirunelveli, Tamil Nadu 627002. The shop publishes no phone number, so the footer does not invent one. Footer credits match theirs: a privacy policy link and "A unit of Wyngroups". The "Designed and developed by Wynstack" credit was removed at the owner's request.

`styles.css` styles the bare `footer` element as a four-column grid and `img` as `max-width:100%`; both had to be reset in `storefront.css` for this footer and logo. Expect more of these — check for a matching older rule before adding CSS.

## Sections, imagery and mobile (24 September 2026)

Sections use the shop's own product photography, never stock images: the hero shows one HOT SELLING machine with its price, and each range and brand tile is illustrated with a product from inside it.

Two traps worth remembering, both from `styles.css` describing the old clothing shop:

Grid columns must be written `minmax(0,1fr)`, not `1fr`. A plain `1fr` keeps an automatic minimum, so the 560px hero image stopped its column shrinking and pushed the whole page wider than a phone screen.

The old mobile rule `.hero h1{white-space:nowrap;max-width:260px}` stopped the headline wrapping on phones. New section classes are now named so they cannot collide — `range-tile`, `maker-tile`, `tile-photo` — and that is the preferred fix when an old rule fights a new section.

Headless Chrome clamps very small `--window-size` widths and then crops the screenshot, which looks exactly like an overflow bug. To judge a phone layout, render the site in a 390px iframe on a wider page, and measure real overflow with `scrollWidth` against `clientWidth` after the products have loaded — an empty page measures clean and proves nothing.

## Admin editors are screens (26 September 2026)

Creating or editing a collection or a category is its own screen, not a modal. The list steps aside for the editor and a "Back to …" control returns to it. Collections use a Shopify-style list and editor with manual or condition-based product membership, product sorting, publishing, image, and search engine fields. The Categories screen edits categories only; collection editing belongs in Collections.

## Shipping and Settings follow Shopify's shape (26 September 2026)

Shipping and delivery is one "General shipping rates" profile card holding a block per zone, each listing its rates as rows; the free-shipping threshold also shows inside every zone as a derived rate. Settings is a two-pane screen: an index of areas on the left (Store details, Checkout, Dashboard sections, Users and permissions) and the chosen one on the right, rather than every panel stacked down the page. Both are presentation only — the store still charges one home-state rate and one rest-of-India rate, and no checkout pricing changed.

## Category landing pages (26 September 2026)

`/category/<slug>` is a real storefront route rendering `CategoryLanding`. It was written but never wired, so every page the Store pages admin published returned the 404 screen. The page also still carried the old clothing prototype's Georgia headings and sage overlay; it now uses Archivo and the ink palette like the rest of the storefront.

Touch targets are raised to 44px under `@media(pointer:coarse)` in `storefront.css` rather than by resizing elements, so desktop density is unchanged.

## Product video is a URL, not an upload (26 September 2026)

`Product.video_url` holds a link the owner pastes. `ProductVideo` reads it: YouTube becomes a `youtube-nocookie.com/embed/` iframe, Vimeo a `player.vimeo.com` iframe, an .mp4/.webm/.mov a `<video>` element, and an unrecognised host a plain external link. Anything that is not `http(s):` is refused outright, so a `javascript:` or `data:` URL can never reach an iframe or a media element. No file is uploaded and nothing is proxied.

## Promotional strips between homepage sections (26 September 2026)

The Website content admin has always offered two banner placements, but the public API only ever served `hero`, so every promotional banner the owner published was invisible. `BannerList` now takes `?placement=` (unknown values fall back to `hero`).

Every homepage section has a slot beneath it. `HomeBanner.section` names the section a strip follows (`HomeBanner.Slot`, ten values in page order), the admin picks it from a dropdown, and `PromoSlot` renders whatever was filed there — more than one banner may share a slot. Tone alternates dark/light across the page as a whole. With nothing published a slot renders nothing: the strips never invent copy or artwork.

Banners have their own entry under Content in the admin nav; it is the same `AdminContentManager` opened with `initialTab="promo"`.

## `both` fill-mode made every admin dialog open off-screen (26 September 2026)

`.adm-content>*` animated with `animation-fill-mode: both`, and the final keyframe's `transform:none` stays applied as an identity matrix once the animation finishes. Any transform on an ancestor makes it the containing block for `position:fixed`, so `.ycms-overlay` centred itself inside the whole scrolled panel rather than the viewport and the editor dialog opened near the bottom of a long page. `backwards` keeps the entry animation and ends on the element's own styles. This affected the collections, discounts and store-pages dialogs too.

## Homepage services row and figures band (26 September 2026)

"More than a shop" links the four Services and Support pages, which previously existed only behind the menu. The figures band counts up to numbers measured from the live catalogue on the page itself (products in stock, brands, ranges); the animation only changes how a true number arrives. Both sit on the existing `.reveal` system, and the `prefers-reduced-motion` block in `storefront.css` is marked `!important`, so it still switches every animation added after it off.

## Homepage strips are two panels, not text over a photo (26 September 2026)

A promotional strip is a copy panel beside the artwork, never copy scrimmed over it. Owner artwork is unpredictable, and a scrim either washes out a pale photo or leaves dark copy unreadable. The tone only decides which side is which, so any image works either way. Both panels are pinned with `grid-area:1/1` and `1/2`: with only `grid-column` set, auto-placement pushed whichever panel came second in the source onto a second row and the strip rendered at twice its height.

The ten section banners were composed from the store's own product photography with `backend/_make_banners.py` (a throwaway script, not kept). The white studio background is keyed out by flooding from the frame edge, so a white printer keeps its body, then only components within 20% of the largest are kept, which drops supplier footnotes, wattage badges and sample tiles floating in the white. The fields behind are deliberately pale: a pocket of white enclosed by a cable cannot be reached from the edge, and on a dark field those pockets read as holes.

## Uploaded images are served as same-origin paths (26 September 2026)

`get_image` on the public banner, product and collection serializers used to return `request.build_absolute_uri(...)`, which pins the URL to the host Django was reached on. In development that is `http://127.0.0.1:8000`, so an uploaded image loaded only in a browser on the same machine and 404'd on a phone or any other device on the network — the section banners appeared with no artwork. They now return `image.url`, a path: the dev server proxies `/media` and in production the same host serves it. Products whose picture is a pasted CDN link were never affected, which is why this hid for so long.

## `crypto.randomUUID` is not available off localhost (26 September 2026)

`Checkout` seeded its idempotency key with `crypto.randomUUID()`. That API exists only in a secure context, so on a phone opening the site over plain HTTP on the local network it is `undefined`; the call threw during render and React tore down the whole tree, leaving checkout a blank white page. `utils/id.ts` now provides `randomId()`, which prefers `randomUUID`, falls back to `crypto.getRandomValues` (no secure-context restriction) and finally to `Math.random`. Worth remembering for anything else added from the Web Crypto API.

## Touch targets are stated once, at the end of storefront.css (26 September 2026)

Every previous attempt was undone by a later unconditional or `max-width` rule — `.section-button` got `min-height:44px` under `pointer:coarse` and then 38px from a `max-width:640px` block three lines below. The `pointer:coarse` blocks at the end of the file are the last word and new ones belong there.

Two techniques worth reusing. A control that is a line of text inside a dense grid (`.product-name`) gets `padding:12px 0;margin:-12px 0`: the band a finger has to find grows to 44px and the layout is byte-for-byte unchanged.

The carousel dots needed the other technique, and the first two attempts were wrong. Padding the button and clipping its background fails twice over: the selected dot sets `background` as a **shorthand**, which resets `background-clip` to `border-box` and painted the whole 44px target as a white square on the banner; and `box-shadow` is drawn from the border box whatever the clip, so each target also cast its own faint rectangle. Removing the `scaleX(.3)` to widen the target changed the design. What works is separating the two jobs: the button is an invisible 34x44 slot, and a `::before` draws the bar with the original 26px width, scale animation and shadow. **When a control is smaller than a finger because it is styled small, move the paint to a pseudo-element rather than growing the element that carries the paint.**

Note when auditing: `Emulation.setDeviceMetricsOverride` with `mobile:true` does **not** make `pointer:coarse` match. Without `Emulation.setTouchEmulationEnabled` every touch rule in this stylesheet is inactive and the measurements are wrong.

## Admin on a phone: header collapse and touch sizing (27 September 2026)

Every manager's page header is a title beside a primary action with `flex-wrap:nowrap`. At 390px the title won and the button was crushed — on Discounts "Create discount" became a 30x22 orange blob with its label painted off the right edge of the screen. Those headers now wrap below 700px and the action holds its size.

The bottom bar is the entire navigation on a phone and it was 37px rows labelled at 9px: the smallest type in the product on the control used most. It is now 52px rows at 10.5px, and the 9px/10px kickers and eyebrows across the managers are at 11px.

At phone widths the bottom bar shows Home, Orders, Products, Store and More without horizontal scrolling. More opens a full list of permitted sections and nested screens. Keep this list permission-aware, close it after selection, and keep each target large enough to tap.

**Specificity trap worth remembering.** Each manager's stylesheet (`AdminXManager.css`) is imported by its component, so Vite injects it *after* `admin-theme.css`. At equal specificity the manager wins, and a rule appended to the end of `admin-theme.css` silently loses. Two cases hit this: `.adm-shell .yov-toolbar select` and `.adm-shell .adm-money-input input:not([type=checkbox]):not([type=radio])` already carried `min-height:34px`, and a bare `.yov-toolbar select` never took effect. Match the existing selector's specificity rather than assuming file order decides.

As on the storefront, a row action inside a table gets `padding-block` with a cancelling negative `margin-block` so the target reaches 44px and no table changes height.

## The icon-only header button was invisible (27 September 2026)

Categories, Collections and Discounts each shrink their header action to an icon below ~700px with `font-size:0`. Phosphor icons are sized in `em`, so that collapses the icon as well as the label — only Categories set a pixel size beside it, which left Collections and Discounts with a blank orange rectangle and no way to tell what it did. The label is restored on all three now that those headers wrap.

## Shop by category is a circle (27 September 2026)

The ranges are round tiles with the name under them — the pattern Flipkart and Amazon use — set directly below the hero. The circle stays white inside: nearly every product is photographed on white, so a tinted fill would show the picture's own white square inside the round frame. The range's colour goes on the ring, where nothing overlaps it, and thickens into a halo on hover. The picture is inset 21% so a square subject (the build plate) keeps its corners clear of the ring, and under 640px the name holds two lines so a range that wraps does not push its count out of line with the rest of the row.

The card layout below it came first and the circle rules replace it; both are kept because the circle rules only override what they need to.

## Shop by category as a card, superseded (27 September 2026)

`.range-tile` is given `padding:0` for the photo layout at line ~364 and then `padding:22px 20px` by a later rule in the same file, so the picture was inset instead of filling the card. Restated at the end of the stylesheet: picture panel, a line of type under it, the whole card lifting on hover with the arrow fading in (the arrow stays visible under `max-width:640px`, since there is no hover on a phone).

The picture panel is white, not `--shade`. Sampling the corner pixel of the picture each range resolves to: six of the seven are on pure white and only Spare Parts was not, so white is the right panel.

Every Bambu Lab spare-part photograph is shot on `#f7f7f7`, so swapping to a different spare part would only move the grey box, not remove it. `public/categories/spare-parts.jpg` is that range's build plate with the backdrop flooded to true white, pinned through `CATEGORY_IMAGES` in `catalogue.ts`. A range with no entry there still falls back to a product photograph.

It is pinned in the frontend rather than written to `Category.image_url` on purpose: that field is a `URLField` and `AdminCategorySerializer` uses `fields = "__all__"`, so DRF validates it as a URL on every admin edit and a `/categories/...` path would make the category uneditable.

## A colour per range (27 September 2026)

`CATEGORY_TINTS` in `catalogue.ts` gives each range an `ink` and a `wash`, passed to the card as `--tint` and `--tint-wash`. The ink paints the rule that draws across the top of the card on hover, the arrow and the hover border; the wash sits behind the caption. A range with no entry falls back to the store accent, so adding a range needs no colour to look right.

The tint never goes behind the photograph. Almost every product is shot on white, and a tinted picture panel puts back exactly the box these cards were rebuilt to remove — the caption area is the only part with no photograph in it, which is why the colour lives there.

## Uploading a file in any admin editor was refused (27 September 2026)

`image_url` is a `URLField` on Product, Category, Collection and HomeBanner, and every admin serializer uses `fields = "__all__"`, so DRF validated it as a full URL. The upload endpoint returns a stored path (`/media/banners/x.jpg`). Browsing for a file therefore uploaded it and then refused the save with "Enter a valid URL" — in all four editors. `StoredMediaURLField` now accepts a path under `MEDIA_URL` and still requires http(s) for anything else, so `javascript:` and arbitrary paths stay refused.

## Banners take a video (27 September 2026)

`SlideMedia` has always rendered a hero slide as a silent looping `<video>` when the file ends `.mp4/.webm/.mov/.m4v`; only the admin could not supply one. `staff_upload_image` now also accepts a file under the key `video`, limited to the banners folder and 20 MB, and checks the magic bytes agree with the extension rather than trusting the name or the browser's content type — an executable renamed `.mp4` is refused. `AdminImageField` takes `allowVideo` and previews a clip; the banner card and the live preview render one too.

**Check which server is actually serving before concluding a backend change did not work.** Four `manage.py runserver` processes had accumulated over this session and port 8000 was held by a stale one, so the new `video` key looked unsupported for several rounds of debugging.

## Collections reach the storefront (30 September 2026)

Published collections are storefront content, not admin-only bookkeeping. The admin
had always been able to create and publish them and `/api/v1/collections/` had always
served them, but nothing on the storefront read that endpoint: `/collections`
redirected to `/shop` and no `/collection/:slug` route existed, so a published
collection was invisible to shoppers.

Collections now have a `/collections` index and a `/collection/:slug` landing page,
and the homepage carries a "Shop by collection" band between the category tiles and
New Arrivals. All three render from `useCollections()`, so publishing a collection in
the admin puts it on the storefront with no code change. The band and the index hide
themselves when nothing is published rather than showing an empty heading.

Collections keep the admin's Draft/Published workflow: `Collection.is_active` stays
`False` by default, matching the editor's "Publish collection" checkbox and the
All/Published/Draft tabs. A draft 404s on the detail route rather than going live the
moment it is saved. This is deliberately unlike `Category.is_active`, which defaults
to `True` because categories have no draft step.

The product order the serializer returns is the admin's chosen order — manual
arrangement, title, newest or price, per `product_sort`. Consumers must map ids to
products (`collectionProducts()`) and never `products.filter(...)`, which silently
reimposes catalogue order and throws that choice away.

Collections are also a header nav entry, sitting after All products as the last plain
range so the `margin-left:auto` that pushes Services and Support right — keyed on the
first `.nav-utility` following a plain range — still applies. The entry renders from
the same hook, so it is absent until something is published and its dropdown lists the
published collections. The rest of the nav stays the hardcoded `MENU` constant in
`src/catalogue.ts`.

Adding that tenth entry broke the header: `.header-inner` is capped at 1280px, so
above 1340px the bar never gets wider, and the 13px/7px range sizing that fitted nine
overflowed across the search box at every desktop width. The compact sizing is now
unconditional, and `.primary-nav` is `flex:0 0 auto` with the search taking the
remainder — previously the nav was `flex:1` with `min-width:0`, so it was handed a box
narrower than its own no-wrap contents and simply spilled over the search instead of
the search giving way. Verified down to 1001px, the last width before the drawer.

## Inventory follows Shopify's four states (30 September 2026)

Inventory counted one number per variant, `stock_on_hand`, and deducted it when an
order was placed. That number was really *available*, so the admin could not answer
"how many are actually on the shelf" or "how many are already sold", and a cancelled
order had to be restocked to undo the deduction.

Stock is now counted the way Shopify counts it:

    on hand     everything physically in the warehouse
    committed   sold on an order that has not shipped (derived from OrderItem)
    unavailable on hand but not sellable: damaged, held for checking
    available   on hand - committed - unavailable

`stock_on_hand` keeps its name but now means **on hand**. `unavailable` and
`incoming` are new columns. Committed and available are never stored: committed is
read from the orders so it cannot drift from them, and available falls out of the
other three. `Order.UNFULFILLED_STATUSES` is the single definition of committed.

**Stock now moves when goods move, not when money does.** Placing an order commits
units and writes no movement; shipping removes them from on hand and writes one.
Cancelling therefore restocks nothing — dropping out of `UNFULFILLED_STATUSES`
releases the commitment by itself, and the old restock would now double the stock of
every cancelled order. An order cannot reach cancelled from shipped, so no case is
left where stock really did leave.

Returns restock for the first time. `StockMovement.Reason.RETURN` had existed since
the beginning but nothing ever wrote one, so returned goods left inventory for good.
Receiving a return now puts the units back, guarded on the shipment's own movement:
only units that actually left can come back, and only once.

Damage does not leave the warehouse, it stops being sellable, so it moves units into
`unavailable` and leaves on hand alone; `release` is its counterpart. An adjustment
that would cut into committed units is refused rather than leaving an order that
cannot be filled.

The storefront's stock test reads `available`, never on hand. Testing on hand would
keep a sold-out product looking buyable until its parcel physically left.

The screen itself follows Shopify: saved-view tabs (All, Low stock, Out of stock,
Committed, Incoming, Unavailable), the totals stated inline above the table rather
than in stat cards, columns Product / SKU / Unavailable / Committed / Available /
On hand / Incoming, an editable On hand cell per row with a sticky save bar, and
availability previewing as you type. `.yinv-stats` is no longer rendered. Every
inline save still goes through the adjust endpoint so each one records a movement,
and a partial failure names the SKUs that did not save.

Low stock stays a fixed 5 (`LOW_STOCK_AT` in `views.py`), stated once so the tile,
the saved view and the row colour cannot drift. Shopify has no per-SKU reorder point
on this screen either.

## Categories and Collections as Shopify resource lists (30 September 2026)

Both product screens now follow the same resource-list shape as Inventory, so the
three read as one product rather than three.

**Categories** was the outlier: a card headed "Category tree" holding a row list with
no column headers, no product counts, no saved views and no bulk actions, and a trail
that repeated the name of every top-level category ("3D Pen / 3D Pen", because a
top-level category's path is just itself). It is now saved views (All / Active /
Hidden with counts), a filter bar with search and sort, and a real table: Category,
Handle, Parent, Products, Navigation, Status. The trail is gone; Parent is its own
column and reads "—" at top level.

The category editor follows Shopify's two-column form: the record's own fields in the
main column (Category, Search engine listing) and the decisions about it in sidebar
cards (Status, Organization). `show_in_navigation` is editable there for the first
time — it was a model field the admin never exposed.

**Collections** already had the views, filter bar and table, so it gained only what it
lacked: row tick boxes with a select-all, and a bulk bar offering Publish and
Unpublish. "Type" is now "Product conditions", matching Shopify's own wording, and the
per-row Publish link stays for a single change.

`product_count` and `child_count` are annotated on `StaffCategoryViewSet`'s queryset
rather than computed per row, and they are the same two figures `destroy` refuses on,
so what the table reports and what blocks a delete cannot disagree.

Both bulk actions follow the Orders rule already set out above: they report per record
what did not happen and why rather than claiming a clean sweep, and the selection is
dropped whenever the view, search or sort changes what is listed, so a stale tick
cannot act on a row that is no longer visible.

`.ycat-row`, `.ycat-row-main` and `.ycat-panel-head` are no longer rendered.

## Collection pages have no hero (30 September 2026)

The collection landing page opened on a full-bleed hero carrying the collection's
image, its title and a jump link to the grid below. That is gone: the page now opens
on its title and the products are the first thing in view.

A collection's image is chosen as tile artwork for the homepage band and the
/collections index, not as a wide banner, so stretching it across the top pushed the
grid below the fold and said nothing the heading did not — and the title appeared
twice, once in the hero and again on the section beneath it.

Category pages lost their hero too (30 September 2026, same day). The earlier note
here said they would keep it; they do not. A category created in the admin has no
artwork, so its hero rendered as a bare dark band above an empty page, and the two
landing pages no longer matched each other.

Both pages now share one treatment: `.landing-head` and `.landing-note` on a
`.cat-page`, with the eyebrow, title, description and count stacked above the grid.
The `.cat-hero` rules are deleted, not merely unused -- nothing renders one.

The heading block has to beat `.cat-products>div:first-child`, which is the category
page's flex row putting eyebrow, title and count on one line; without a hero the
heading is the page's opening, so it stacks and stays left.

## Shop by category comes from the admin (30 September 2026)

The homepage's "Shop by category" tiles were built from the `CATEGORIES` constant in
`src/catalogue.ts`, filtered to those with at least one product whose `category`
string matched. A category added, renamed, reordered or hidden in the admin changed
nothing on the storefront, which is how a newly created category could sit in the
dashboard and never appear.

The tiles are the active categories from `/api/v1/categories/` now, in the admin's own
`sort_order`, and each one opens `/category/<handle>` — the landing page, which is
admin-managed too and says "Products are coming soon" plainly when nothing has been
assigned yet. Previously they pointed at `/shop?category=<name>`, which for an empty
category is a dead end with no explanation.

Every active category is shown, including one with no products. A category the owner
has just created is exactly the case they want to see, and hiding it until it has
stock is what made this look broken. Hiding a category is `is_active` in the admin.

`categoryProducts()` in `services/categories.ts` is the one matching rule, shared by
the tiles and the landing page: assigned through `category_ref` first, then the name
match as the fallback for a product whose category was only ever a string. Shared so a
tile can never promise a different number of products than the page it opens.

The tile's circle is always drawn. A category with no artwork and no products to
borrow a photograph from used to collapse to bare floating text that broke the row;
initials hold the shape until an image is set.

**The category editor gained the fields that make this controllable.** `image_url`,
`headline`, `eyebrow`, `seo_title` and `seo_description` were model fields the admin
never exposed, so the tile artwork and the landing page's hero could not be changed
without editing the database. The uploader already allowed a `categories` folder.

The header nav and the footer's Shop column are still the hardcoded `MENU`/`CATEGORIES`
constants, so they do not follow the admin yet. Making those dynamic is a separate
change: `MENU` also carries the brand children under each range, which have no model
behind them.

## The nav bar comes from the admin too (30 September 2026)

The header's ranges, the footer's Shop column and the shop page's category filter all
read the admin's categories now, finishing what the homepage tiles started. The
`MENU`/`CATEGORIES` constants no longer drive any of them.

**Which categories appear in the header is `show_in_navigation`.** That is the field's
purpose and it is editable in the category editor as of this session; before that it
was a model field the admin never exposed, so whatever a store's values are, they came
from seed data rather than a decision. If no category has the flag set at all, every
active category is used instead: a store that never configured it should not lose its
whole navigation.

The shop page's category filter deliberately lists **every** active category, not just
the navigable ones. The filter is for finding things, so hiding a range from the bar
should not make its products unfindable.

**Each range's dropdown is read off the catalogue**, not a hand-written list. The
makers under a range are the distinct brands of the products in it, ordered by how
much of the range each one accounts for — which is what the hand-written order was
approximating, and it puts Bambu Lab first under 3D Printer exactly as before. A maker
the shop stops carrying leaves the menu on its own. A range with no products gets no
dropdown rather than a stale one.

Ranges open `/category/<handle>`, matching the homepage tiles; the dropdown's brand
links still go to `/shop?category=&brand=`, which is a filtered shop view and has no
landing page of its own. A range is marked current from either.

The drawer's open-entry state keys off the handle rather than the name, so two
categories sharing a display name cannot open each other's panel.

`MENU` survives in `catalogue.ts` for one reason: it seeds `BRANDS`, the ordered list
behind the homepage's brand wall, which has no model of its own. The wall already
drops any brand with no products, so it self-corrects.

## Category landing page wording

Its error and loading states said "This collection is not available." and "Opening
collection..." on a category page -- leftovers from the component the page was copied
from. They name a category now.

Its eyebrow is the admin's `eyebrow` field, falling back to "CATEGORY" the way the
collection page shows "COLLECTION". Existing categories carry "3D EVOLUTION" from the
seed data, which is why they differ from a newly created one until the owner sets it.

## Collections removed (30 September 2026)

The owner decided collections were not needed. Unlike the Content group, which was
only taken out of the admin, this was a full teardown at the owner's explicit choice
after being shown what each option would destroy.

Gone: the storefront index, landing page, homepage band, nav entry and footer link;
the admin screen; the public and staff endpoints; both serializers; the automated
rules engine (`collection_rules.py`) and the signals that drove it; the
`collections.manage` permission; the `collections` upload folder; and the `Collection`
model itself, with migration `0035` dropping its tables and `Coupon.collections`.

A database backup was taken first (`db.sqlite3.bak-20260930-173219`) -- the three
collections it held are only recoverable from there.

Things that had to move rather than simply be deleted:

* **Coupon targeting** lost its collection scope. A coupon is now scoped by product or
  category only, and `quote()` no longer joins through collections to decide
  eligibility.
* **The import command** mirrored the shop's Shopify HOT SELLING and TinkerX shelves
  into Collection records. It now only sets the `featured` flag from HOT SELLING,
  which is what the homepage's Hot selling row actually reads.
* **The demo fixture** carried two `store.collection` rows; loading it would now fail,
  so they were stripped.
* **The discounts editor** was still sending a `collections` array to the coupon API
  and fetching `collections/` on mount, which would have 404'd.

"COD collection" in the orders screens and the permission catalogue is unrelated
wording and stays.

## Customers and Shipping as Shopify screens (30 September 2026)

**Customers** was a search box in the page header, four stat cards, and a table whose
columns bunched into the left half of the panel because nothing made it fill its
width. It is now the same resource list as Inventory and Categories: saved views
(All / Repeat / New), a filter bar with search and sort, and a full-width table --
Customer, Mobile, Location, Orders, Amount spent, Refunded, Last order -- with the
figures right-aligned and tabular. Shopify's customer index carries no stat cards, so
`.ycust-summary` and `.ycust-list-head` are no longer rendered.

The list is narrowed on the server, not in the browser: `staff_customers` takes
`view`, `sort` and `search`, so a filter cannot disagree with what the rows are.
"New" means a first order inside the last 30 days and "Repeat" means more than one
order ever -- the store has no accounts, so a customer is a mobile number.

That endpoint also gained `city`/`state` for the Location column and lost an N+1: it
ran one query per row to find each guest's latest order, and now fetches them all in
one pass keyed by mobile. The displayed name is still the one on the most recent
order for that number, so a mobile used under two names shows the newer one.

**Shipping and delivery** already read like Shopify's shipping profiles -- zones, rate
names, conditions, prices. Two things were wrong. Its actions row was rendered
always and merely transparent until dirty, so with nothing to save the Save button
appeared to float loose over the rate inputs below it; it is now a contextual save bar
that exists only while there are unsaved changes, dark and full width like the
inventory screen's, and it carries Discard as well as Save. And `.adm-ship` was capped
at 860px while every other screen runs to 1180px, which left a third of the page empty.

Discard restores from the already-loaded settings rather than re-fetching, so it is
instant and cannot fail halfway.

## Payments as a Shopify resource list (30 September 2026)

Orders already followed Shopify: task views, a filter bar, tick boxes, a bulk bar and
a table of Order / Date / Customer / Total / Payment / Fulfilment / Items. It was left
alone.

Payments did not, and was the odd screen out in this admin:

* Five stat cards. Shopify's payments view has none, and the counts were already on
  the tabs below them. Removed; the Razorpay strip stays, because whether the gateway
  and its webhook are configured is worth seeing.
* Pill tabs with a filled dark "All orders", where Orders, Inventory, Categories and
  Customers all use underlined tabs. Now underlined like the rest.
* A master-detail split: a half-width list of cards beside a panel that read "Select
  an order" and was empty most of the time. The list is a full-width table now --
  Order, Date, Customer, Total, Payment, Method, Reference -- and the detail appears
  beneath it once a row is chosen, so no half of the page sits empty.

Two labelling bugs went with it. The badges read "paid" and "cod due" because `label()`
only replaced underscores, while Orders showed "Paid" and "COD due"; Payments now uses
the same `PAYMENT` map so the two screens cannot disagree. And `.yops-facts strong`
carried `text-transform:capitalize`, which title-cased whole phrases -- "COD due"
became "COD Due" and "cod" became "Cod". That is the same trap already recorded for
the Home page: the spelling belongs in the markup, not in a CSS transform.

`.pay-metrics` and `.yops-grid` are no longer rendered.

## Online store: one place to edit the storefront (30 September 2026)

The Content group was taken out of the admin on 27 September "while preparing a new
plan". This is that replacement, and it is one sidebar entry rather than a group:
**Online store**, guarded by `content.manage`.

It manages the homepage banners, which is the part of the storefront that was live and
unmanageable. Thirteen HomeBanner rows -- three hero slides and ten promotional strips,
six of them showing -- were driving the carousel and the strips between homepage
sections, with the staff API wired and the public API serving them, but no screen to
edit them since `AdminContentManager` was deleted.

Built on the same resource-list shape as the rest of the admin: saved views for the two
placements, a search, a table with artwork thumbnails, bulk Show/Hide, and an editor
with the wording in the main column and Visibility, Artwork and Placement as sidebar
cards. The uploader takes a clip as well as a picture, because a hero slide already
renders a silent looping video when the file is one. Store name, contact and the policy
pages stay in Settings; they were never the gap.

**A pre-existing bug had to be fixed first, or the screen could not save anything.**
The seeded banners keep their artwork at `/images/banners/...`, a path served by the
frontend, but `StoredMediaURLField` accepted only paths under `MEDIA_URL` or full
http(s) addresses. Opening any seeded banner and pressing Save returned "Enter a link
starting with http:// or https://" for a field the owner had not touched. Same-origin
paths are accepted now. `//evil.com` is protocol-relative and points off-site so it is
still refused, and `javascript:` never starts with "/" at all.

## Browse our latest products is a checkbox (30 September 2026)

That shelf was `inStock.slice(0,8)` -- whatever eight in-stock products happened to come
first, with nothing the owner could set. `Product.show_in_latest` drives it now, as a
checkbox in the product editor beside "Feature on storefront" (which drives Hot selling).

With none ticked the shelf falls back to the first eight in stock, exactly as before, so
it is never empty on a store that has not chosen any -- the same fallback rule as
`show_in_navigation` on categories.

## The three homepage product rows (30 September 2026)

Each row on the homepage is now controlled the way it should be, and the product
editor says which row each checkbox feeds:

* **Hot selling** -- `Product.featured`, which always drove it. The checkbox existed
  but was labelled "Feature on storefront", which named no row, so it was not obvious
  it was this one. It now reads "Show in Hot selling".
* **Browse our latest products** -- `Product.show_in_latest`, added the same day.
* **Printers under a price** -- no checkbox, and deliberately so. A printer at or
  under the cap appears as soon as it is in stock, which is what "automatic" means
  here; there is nothing for the owner to remember to tick.

Two things about that last row were brittle and are not any more. Its categories were
a hardcoded `['3D Printer','Resin Printer']`, so a printer range added in the admin
later would never have qualified; the match is on the category name containing
"printer" instead, which is the same two categories today and needs no edit for the
next one. And the ₹50,000 cap was written into the filter and again into the heading,
so changing one would have left the other advertising a different price -- it is
`AFFORDABLE_CAP` once, with the heading formatted from it.

Worth knowing: that row currently leads with wash and cure stations, because they are
filed under the Resin Printer category. That is catalogue data, not the filter -- it
was true before this change too. Recategorising them is the fix if it is not wanted.

## Delivery priced by weight (30 September 2026)

Filament and resin are bought by the kilogram, so one flat price per order either
overcharged a single spool or undercharged a box of ten. `ShippingWeightRate` adds
weight bands, edited in a **Rates by weight** card under the general rates on
Shipping and delivery.

**Bands belong to a category, not to the store.** A category with bands is priced from
them; a category without keeps the flat rate it always had, so setting filament up
changes nothing for printers. That is what "separate shipping for filament and resin"
means here.

**A band is fed by its own category's weight, not the whole cart.** A spool does not
get dearer because a printer is in the basket beside it. Which rate then wins is
unchanged: the dearest applicable rate still carries the order, one parcel one rate.

Band edges are inclusive below and exclusive above, so bands written 0-2 kg and
2-5 kg do not both claim exactly 2 kg. `max_grams` empty means "and over"; the
heaviest band needs it, because a parcel past the end of the table falls back to the
flat rate rather than shipping free. The card warns when no band is left open-ended.
Overlapping and inverted bands are refused rather than resolved silently -- with an
overlap the price would depend on which row was read first.

Each band saves on blur through its own endpoint, so this card does not join the
page's single Save. `shipping.rates` guards it, the same permission as the rest of
the page.

Set up as of this date: Filament and Resin both carry 0-2 kg at the existing flat
rate (49 / 99), 2-5 kg at 99 / 199, and 5 kg and over at 149 / 299. The first band
deliberately matches what a single spool cost before, so nothing changed for a light
order; the heavier tiers are a starting point to adjust.

**Only filament carries weights.** All 59 filament variants are 1350 g; every other
category's variants are 0 g. That is correct for now -- filament is the weight-priced
range -- but a category given bands whose products have no weight will land every
order in the lowest band. The Resin category has no products at all yet, so its bands
do nothing until some are filed under it with weights set.

## Sign-in is required to order (30 September 2026)

This reverses the guest-checkout decision of 21 September, at the owner's
request. Firebase supports email/password sign-in as well as the original
Google sign-in. Email/password registration sends a verification link; the
server accepts only verified Firebase emails. Keep Google available for
customers whose existing orders belong to their Google Firebase UID.

A customer is a `Customer` row keyed on the **Firebase UID**, never the email.
Google addresses can change, and matching on one would let a changed address
orphan somebody's history.

The browser gets an ID token from Firebase and sends it once; the server verifies
it against Google's certificates and returns a session cookie. Nothing the
browser claims is trusted before that check -- a client can assert any identity.
The token is not kept afterwards: a Django session is what the staff side already
uses, so one session and CSRF setup covers both, and a second source of truth in
the browser would only invite the two to disagree about who is signed in.

`checkout_order` refuses an anonymous caller with 401 **before reading the
payload**, so probing it reveals nothing about what the endpoint accepts. It also
enforces CSRF explicitly: DRF only does that when it has authenticated a Django
user, and a customer is not one, so nothing else would have checked it.
`SESSION_COOKIE_SAMESITE="Lax"` is the first lock and this is the second.

The email is copied onto the order rather than read through the relation, so a
later change of Google address cannot rewrite where an old receipt was sent. The
mobile is still collected per delivery, because an address can be somebody
else's; the account keeps the last one only to prefill the next checkout.

**The five orders placed before this are left unlinked**, by choice. They stay in
the admin and remain findable on Track order by number and mobile, and they are
not claimed by whoever later signs in with a matching number -- nobody should
inherit an order by reusing a phone number.

## Order emails through Brevo (30 September 2026)

Email is a second channel on the existing notification outbox, beside WhatsApp,
not a replacement. `queue_notification` queues one event per channel the order
can be reached on, and the unique constraint on (order, event_type, channel)
keeps re-queuing safe. Declining WhatsApp still gets the email, and an order with
no email still gets the WhatsApp message.

`send_order_email` is the counterpart to `send_whatsapp` and deliberately the
same shape: it reports what is queued, and refuses to send until `BREVO_API_KEY`
is set so a half-finished setup parks nothing in review.

**The WhatsApp worker had to be scoped to its own channel.** It filtered on
status alone, so adding a second channel to the same outbox would have had it
trying to send emails over Meta.

Credentials for both are named in `.env.example` and are not in the repository:
`GOOGLE_APPLICATION_CREDENTIALS` or `FIREBASE_CREDENTIALS` for the service
account, `BREVO_API_KEY` with a sender address Brevo has verified, and the four
`VITE_FIREBASE_*` values for the browser. The `VITE_` ones ship in the bundle by
design; they identify the project and authorise nothing, because the server
verifies the token.

## The account page (30 September 2026)

`/account` is where a signed-in customer finds their own orders: number, date,
destination, status, items, delivery, payment and tracking, with a progress rail
per order. Reached from the account menu in the header and from the footer.

**History is scoped to `customer=`, never to the email or the mobile.** Matching
on either would hand somebody another person's order the moment a number was
recycled or a Google address changed hands.

The rail only renders while an order is still moving. Cancelled, returned and
refunded are ends rather than steps, and showing a progress bar on one would be
telling somebody their parcel is on its way.

`customer_order_shape()` in views.py is the one definition of what an order looks
like to a customer, shared by this page and the Track order lookup so the two
cannot drift. It deliberately leaves out the staff note, the idempotency key, the
request hash, the provider references, the email and the mobile; a test asserts
none of them appear.

The empty state names the Track order page, because the orders placed before
sign-in existed belong to no account and would otherwise look lost.

## The sign-in page, and why sign-in is a redirect (30 September 2026)

`/signin` is a real page, not only a button. Signing in navigates away to Google
and has to come back somewhere, and this is where the return leg lands before
forwarding the customer on. The header, the checkout gate and the account gate
all link to it rather than starting the flow themselves.

`?next=` says where to go afterwards, and **only a path on this site is
accepted**. It arrives in the URL, so without that check a crafted link could
carry somebody off to another domain the instant they signed in, which is the
shape of a phishing hop. `//evil.com` is a URL rather than a path and is refused
with the rest.

**Popup sign-in did not work and was replaced.** `signInWithPopup` needs the
opened window to post its result back; when that message never arrives the
promise never settles -- neither resolving nor rejecting -- so the button sat on
"Signing in..." forever with nothing to report and no request ever reaching the
server. The redirect flow has no second window to lose track of.

**The cause of both was the auth handler being third-party.** It lives on
`<project>.firebaseapp.com`, and browser storage partitioning stops a
third-party origin handing its result back. Vite now proxies `/__/auth` and
`/__/firebase` to Firebase, so the handler runs on this origin, and
`VITE_FIREBASE_AUTH_DOMAIN` is this host rather than firebaseapp.com. That is
Firebase's own recommendation. **A deployment needs the same proxy and its own
domain in Firebase's authorised list.**

Two guards came out of this and should stay:

* `completeSignIn` has a 12-second timeout. A promise that never settles is
  worse than one that fails, because a failure can at least be shown; without it
  the page froze on "Checking your account...".
* The header renders its sign-in error. It used to swallow them, which was
  indistinguishable from the button doing nothing.

`.signin-card` sets `box-sizing:border-box` explicitly. The storefront has no
global reset, so padding would otherwise be added to a 100% width.

## Preorder and location decision (13 October 2026)

Carts containing a preorder accept manual payment ("Pay later") only, enforced on the server, and they get it even while `manual_payment_enabled` is off -- otherwise a preorder could not be bought. The quote reports `manual_required` alongside `manual_available`. After successful placement show a popup saying “We will contact you soon”; payment remains pending until staff records it. Manual preorders do not open Razorpay or expire as online checkout attempts. Regular carts keep online payment and, when the owner has it on, Pay later. Cash on delivery stays retired (see "Pay later at checkout" below). The Location page shows the store address, contact number, email and map link from StoreSettings; staff can add or update them using the Location editor.

## Pay later at checkout (20 October 2026)

`manual` is now a checkout choice, labelled "Pay later", behind the
`StoreSettings.manual_payment_enabled` switch in Settings > Checkout (off by
default; the option is hidden at checkout while off). The customer places the
order and the team calls or messages them to collect payment -- no UPI or bank
details are shown. The order is `payment_status=pending` with no
`payment_expires_at` and no Razorpay order, and the order-placed email says the
team will be in touch. The existing "payment must be captured before
fulfilment" gate applies, so staff record the payment with "Record payment" on
the order before confirming it; an unpaid pay-later order can still be cancelled.

## SEO: the shell is rewritten per page (20 October 2026)

`backend/store/seo.py` serves every storefront address. It strips the build's
default `<title>`, description and robots tags from `index.html` and writes the
page's own: title, description, canonical, Open Graph/Twitter, and schema.org
JSON-LD (Organization + WebSite on home, Product + BreadcrumbList on products,
BreadcrumbList on categories, BlogPosting on posts). Link previews on WhatsApp
and Facebook depend on this because they never run JavaScript.

A missing or draft product, category, post or page, and any unknown address,
answers **404** with `noindex`. Checkout, account, bag, sign-in and `/staff`
answer 200 with `noindex,nofollow`. `robots.txt` and `sitemap.xml` are Django
views; do not add static copies to `public/`, which WhiteNoise would serve first.
`WHITENOISE_INDEX_FILE` is off so `/` reaches the view too. Set `SITE_URL` in
production so canonical links name the real domain.

`index.html` no longer carries `noindex`. Client-side, `usePageTitle` keeps the
tab title right while navigating without a reload.

