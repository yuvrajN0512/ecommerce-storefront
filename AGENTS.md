# Prototype Instructions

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

Customers must be able to order as guests; no account or sign-in is required. The current frontend preview may collect details for an on-page review, but it must not claim to place an order or charge a customer until the Django checkout and payment/COD processing are connected.

The guest checkout is a three-step flow: delivery address, a dedicated payment-method page, and order review. Payment choices include UPI, card, net banking, and cash on delivery as preview preferences. Never collect card numbers, UPI credentials, or claim that a payment/order completed before the backend and payment provider are integrated.

Guest checkout must not ask for an email address. Collect a mobile number for order contact and require exactly six numeric digits for the delivery PIN code.

## Nationwide delivery and providers (22 September 2026)

Yuvii accepts delivery addresses across India. Keep a six-digit PIN code in checkout addresses, but do not require staff to maintain a serviceable-PIN allowlist. Use one store-wide shipping fee with an optional free-shipping threshold. The owner's chosen providers are iCarry for shipping and Razorpay for online payments; integrations are pending and must not be presented as active before they are connected and tested.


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

## Orders list (24 September 2026)

The orders table is Order, Date, Customer, Total, Payment, Fulfilment, Items, with a tick box per row and a select-all in the header. Selecting rows reveals a bar carrying Print, Mark as and Capture payments. Mark as offers In progress, Fulfilled, On hold and Delivered, which map to `processing`, `packed`, `on_hold` and `delivered`; "Fulfilled" deliberately means packed, because shipping requires a tracking number and would fail in bulk. Fulfilment is read from the order's stage through the `FULFILMENT` map rather than stored separately.

Bulk actions always report what did not happen and why, per order, rather than claiming a clean sweep. Selections are dropped when the page or filter changes so a stale tick cannot act on an order that is no longer visible.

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

Contact details are the ones the shop publishes in its privacy policy: 3devolution.in@gmail.com and 11L Saint Thomas Road, Palayamkottai, Tirunelveli, Tamil Nadu 627002. The shop publishes no phone number, so the footer does not invent one. Footer credits match theirs: a privacy policy link, "A unit of Wyngroups", and "Designed and developed by Wynstack".

`styles.css` styles the bare `footer` element as a four-column grid and `img` as `max-width:100%`; both had to be reset in `storefront.css` for this footer and logo. Expect more of these — check for a matching older rule before adding CSS.

## Sections, imagery and mobile (24 September 2026)

Sections use the shop's own product photography, never stock images: the hero shows one HOT SELLING machine with its price, and each range and brand tile is illustrated with a product from inside it.

Two traps worth remembering, both from `styles.css` describing the old clothing shop:

Grid columns must be written `minmax(0,1fr)`, not `1fr`. A plain `1fr` keeps an automatic minimum, so the 560px hero image stopped its column shrinking and pushed the whole page wider than a phone screen.

The old mobile rule `.hero h1{white-space:nowrap;max-width:260px}` stopped the headline wrapping on phones. New section classes are now named so they cannot collide — `range-tile`, `maker-tile`, `tile-photo` — and that is the preferred fix when an old rule fights a new section.

Headless Chrome clamps very small `--window-size` widths and then crops the screenshot, which looks exactly like an overflow bug. To judge a phone layout, render the site in a 390px iframe on a wider page, and measure real overflow with `scrollWidth` against `clientWidth` after the products have loaded — an empty page measures clean and proves nothing.

## Admin editors are screens (26 September 2026)

Creating or editing a collection or a category is its own screen, not a modal. The list steps aside for the editor and a "Back to …" control returns to it. The collection picker inside the categories page is still a dialog; only the category editor itself became a screen.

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
