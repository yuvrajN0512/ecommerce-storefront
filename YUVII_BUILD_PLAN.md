# Yuvii — Detailed Store Build Plan

**Status:** Original planning edition. Frontend preview is in progress; backend implementation has not started.  
**Scope:** React frontend, Django REST backend and PostgreSQL. Hosting and deployment will be discussed later.

> **Update — 22 September 2026:** Yuvii now requires guest checkout with a mobile number and six-digit PIN code. No customer account or email address is required. The account-based checkout material below is historical and superseded by the current [backend and Shopify-style admin plan](../backend/YUVII_BACKEND_ADMIN_PLAN.md).

This document describes the work in phases, with tasks, dependencies, deliverables and completion checks.

## Contents

- [Store requirements](#store-requirements)
- [Project structure](#project-structure)
- [Phases and delivery gates](#phases-and-delivery-gates)
- [Phase 01: Requirements and operating rules](#phase-01-requirements-and-operating-rules)
- [Phase 02: Yuvii design and customer journeys](#phase-02-yuvii-design-and-customer-journeys)
- [Phase 03: Project foundation and architecture](#phase-03-project-foundation-and-architecture)
- [Phase 04: Catalogue, inventory and admin](#phase-04-catalogue-inventory-and-admin)
- [Phase 05: Connected React storefront](#phase-05-connected-react-storefront)
- [Phase 06: Accounts, addresses and shopping bag](#phase-06-accounts-addresses-and-shopping-bag)
- [Phase 07: Checkout, orders and COD](#phase-07-checkout-orders-and-cod)
- [Phase 08: Online payment and refunds](#phase-08-online-payment-and-refunds)
- [Phase 09: Fulfilment, support and exchanges](#phase-09-fulfilment-support-and-exchanges)
- [Phase 10: Content, testing and build handover](#phase-10-content-testing-and-build-handover)
- [API contract and quality checklist](#api-contract-and-quality-checklist)
- [Remaining inputs and next steps](#remaining-inputs-and-next-steps)

## Store requirements

**Brand:** Yuvii  
**Document version:** 1.0  
**Prepared:** 21 September 2026

Planning edition 1.0 | 21 September 2026

| Confirmed requirement | Build direction |
| --- | --- |
| Business | Own-brand store; existing inventory; approximately 100 products |
| Catalogue | Men, women and kids; mixed clothing styles |
| Customer experience | INR pricing; account required for checkout; online payments and COD |
| Delivery | India-wide intent, subject to actual pincode serviceability |
| Technology | React frontend, Django REST backend, PostgreSQL database |
| Project structure | Separate frontend/ and backend/ folders |
| Current boundary | Build and local/staging-ready verification; hosting discussion deferred |

### Purpose of this document

A reviewable implementation roadmap from requirements to a tested store build. Each phase lists tasks, outputs, dependencies and acceptance checks. It is a proposal for development, not a claim that the application or integrations already exist.

### Planning assumptions

The 100 products are treated as clothing designs, each potentially containing multiple size/colour SKUs. Product photographs are not yet available. Payment provider, shipping partner, commercial policies and infrastructure remain undecided.

## Project structure

```text
yuvii/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── features/
│   │   │   ├── accounts/
│   │   │   ├── catalog/
│   │   │   ├── cart/
│   │   │   ├── checkout/
│   │   │   └── orders/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── styles/
│   │   └── routes/
│   ├── .env.example
│   └── package.json
├── backend/
│   ├── config/
│   ├── apps/
│   │   ├── accounts/
│   │   ├── catalog/
│   │   ├── inventory/
│   │   ├── carts/
│   │   ├── orders/
│   │   ├── payments/
│   │   └── shipping/
│   ├── tests/
│   ├── manage.py
│   ├── requirements.txt
│   └── .env.example
├── docs/
└── README.md
```

React communicates with Django through the API. Only Django connects to PostgreSQL. Returns and exchanges can begin within the orders module.

```text
React storefront → Django REST API → PostgreSQL
                         ↓
                  Payment provider
```

## Phases and delivery gates

Work progresses in dependency order. Each gate should be demonstrated before starting work that relies on it. No fixed dates are promised before reviewing the existing workspace, content readiness and provider requirements.

| Phase | Main output | Depends on |
| --- | --- | --- |
| 01 - Requirements | Scope, operating rules, acceptance backlog | Owner decisions |
| 02 - Design | Responsive layouts and UI system | 01 |
| 03 - Foundation | Runnable frontend/backend and database | 01 |
| 04 - Catalogue | Product, variant and stock administration | 03 |
| 05 - Storefront | API-connected browsing and product selection | 02, 04 |
| 06 - Accounts and bag | Secure accounts and persistent shopping bag | 03, 05 |
| 07 - Checkout and COD | Accurate orders and stock reservations | 04, 06 |
| 08 - Online payments | Verified test payments and refund workflow | 07; provider selection |
| 09 - After purchase | Tracking, emails, cancellations and exchanges | 07; 08 where relevant |
| 10 - Content and verification | Imported catalogue, critical tests, handover | All previous phases |

### Build boundaries

- Included: customer storefront, Django admin, stock control, account checkout, COD, payment integration, order management, basic shipping rules, returns/exchanges and documentation.
- Deferred: hosting procurement, domain setup, production deployment, live payment activation, courier automation until a partner is selected, and ongoing operational costs.
- Later enhancements: loyalty, recommendations, customer photo reviews, advanced promotions, marketplace sellers and a custom management dashboard.

### Progress reporting

At every gate, review a working demonstration, relevant test results, remaining decisions and known limitations. Keep decisions and scope changes in docs/ so later changes have an explicit impact assessment.

## Phase 01: Requirements and operating rules

Goal: turn the confirmed business scope into precise store behaviour before building checkout or inventory logic.

### Tasks

- Agree category hierarchy for Men, Women and Kids, with mixed-style collections. Define size systems per category, including age-based kids sizing where applicable.
- Prepare the product data template: title, description, category, collection, fabric, fit, care, size chart, colour, size, SKU, price, stock and image references.
- Define when an order may be cancelled, the return/exchange window, excluded items, item-condition checks, shipping responsibility and refund handling. These are owner decisions, not assumed policies.
- Define delivery coverage, shipping charges, any free-shipping threshold, COD eligibility, optional COD fee and limits. Pincode format validation alone does not establish deliverability.
- Agree account verification and login approach. Proposed baseline: email/password registration and password reset; choose verification requirements before enabling purchasing.
- Confirm pricing/tax presentation and invoice requirements with the business owner and accountant. Keep applicable rates configurable instead of hard-coding assumptions.

### Deliverables

Requirements brief, category map, product spreadsheet specification, order/payment/return state diagrams, prioritised backlog and a decision register.

### Acceptance gate

Every customer action has an expected result. Stock deduction and release rules are written down. All unresolved commercial settings are explicitly marked and cannot accidentally become published promises.

### Owner inputs / dependency

Initial product list, price and stock data, sizing information, dispatch details and policy choices. Design and foundation work can continue while non-blocking commercial decisions are pending.

## Phase 02: Yuvii design and customer journeys

Goal: approve a coherent mobile-first shopping experience before implementing the full set of screens.

### Visual direction

Proposed palette: warm white, charcoal and muted burgundy. Use generous spacing, readable typography and product-led layouts. The style is a proposal, subject to your approval. Draw inspiration from clothing stores without copying their logos, photography or brand identity.

### Screens and components

- Design home, category listing, search results, product detail, bag, login/registration, checkout, confirmation, account, order detail and return/exchange request screens.
- Create reusable navigation, product cards, price display, size selectors, colour swatches, gallery, filter drawer, forms, alerts, buttons and pagination.
- Include empty search results, out-of-stock variants, expired login, changed prices, payment failure and unavailable delivery states.
- Plan mobile filter controls and an accessible add-to-bag action. Support keyboard operation, visible focus, labelled inputs and colour choices identified by text.

### Primary journey

Browse collection > view product > choose colour and size > add to bag > sign in > select address > review delivery and total > choose payment > receive order confirmation.

### Deliverables and gate

Approve the home, product listing, product detail and checkout layouts at mobile and desktop sizes. A component/style guide records spacing, typography, colours and interaction states. Avoid fake reviews, fabricated popularity and unsupported delivery promises.

### Reference links

Previously discussed references: [UNIQLO India](https://www.uniqlo.com/in/en/women) for category organisation; [Snitch](https://www.snitch.com/men-bottomwear/buy) for menswear browsing; [Bewakoof](https://www.bewakoof.com/campaign/plus-size-store) for casual and size-focused collections. These are inspiration links, not a completed UX audit.

## Phase 03: Project foundation and architecture

Goal: establish maintainable, separately runnable applications with a documented API contract.

### Frontend tasks

- Set up React and TypeScript, routing, shared layouts, API client, form conventions and formatting/lint checks. Select and pin supported dependency versions during implementation.
- Decide the React rendering strategy before locking the scaffold: public catalogue pages need suitable indexing and metadata. Evaluate prerendering or server rendering against the eventual catalogue update workflow; hosting choices remain deferred.
- Define API error handling, request cancellation, loading states and configuration. Frontend environment variables must contain only public configuration.

### Backend tasks

- Set up Django, Django REST Framework, PostgreSQL and versioned /api/v1/ routes. Create the custom user model before initial migrations.
- Separate configuration from secrets; provide .env.example files and local setup instructions. Add consistent validation errors, pagination and permission conventions.
- Proposed browser authentication: secure cookie-based sessions with CSRF protection. Confirm frontend/API origin layout before configuring cross-origin access; avoid storing session credentials in browser local storage.
- Configure local media handling, development email output and structured logs that exclude secrets and sensitive payment data.

### Deliverables and gate

React and Django run independently; React can call a health/API endpoint; PostgreSQL migrations succeed from a clean database. Setup steps are reproducible, credentials are excluded from version control and anonymous users cannot reach protected actions.

### Folder ownership

frontend/: UI, routes, feature components and API clients. backend/: business rules, permissions, migrations, integrations and tests. docs/: decisions, API contract, catalogue template, verification results and operator guide.

## Phase 04: Catalogue, inventory and admin

Goal: make the database and Django admin capable of representing the actual clothing inventory accurately.

### Data and management tasks

- Create categories, collections, products, size charts, product images and variants. Each variant has a unique SKU, size, colour, price and stock relationship.
- Separate product publication from stock availability. Archive products rather than deleting records required by historical orders.
- Store image ordering, alternative text and colour/variant associations. Validate file type and size; generate suitable display sizes during image processing.
- Implement stock movements with quantities, reasons, timestamps and responsible staff. Track reservations separately from sellable availability.
- Configure admin filters, search, variant editing and staff permissions. Restrict stock adjustments and refunds to authorised roles.
- Implement CSV import with a dry-run preview, required-field validation, duplicate-SKU checks and a downloadable error report. Define update versus create semantics so retries do not duplicate items.

### Core relationship map

Category / Collection > Product > ProductVariant > StockMovement and StockReservation. Product > ProductImage and SizeChart. OrderItem references a variant and retains its own purchased-description and price snapshot.

### Deliverables

Database migrations, product and inventory administration, read-only catalogue APIs, import template and representative sample products. Include multiple colours, sold-out sizes and at least one kids sizing example.

### Acceptance gate

An administrator can create, edit, publish and archive a product; adjust one variant without affecting another; and import a validated file without duplicate SKUs. Public APIs expose only published catalogue data.

## Phase 05: Connected React storefront

Goal: customers can discover and select real catalogue products through a complete responsive interface.

### Implementation tasks

- Build the Yuvii header/footer, home collections and Men/Women/Kids navigation. Feature products through explicit admin-managed selections.
- Connect listings to search, category, size, colour, price and availability filters. Keep filter and sort state in the URL so results can be shared and restored.
- Use server-side pagination and bounded API responses. Avoid loading the entire variant catalogue into every page.
- Build product galleries and variant selection. Update displayed images, price and stock status when a selection changes; disable unavailable purchase choices.
- Show size charts, fabric, fit, washing instructions and approved shipping/return summaries. Provide a clear size-required validation message.
- Add descriptive titles, product metadata, canonical URL rules, sitemap planning and accurate product structured data. Validate public-page output using the rendering approach selected in Phase 03.
- Optimise images and page loading; use appropriate dimensions and lazy loading below the initial view. Avoid shifting layout as images load.

### Deliverables and gate

Home, listing, search and detail pages consume Django APIs. Filters combine correctly, pagination remains stable and variant selections identify the right SKU. Mobile and keyboard users can complete product selection, and missing photos use clearly marked development placeholders.

### Verification examples

Search with no results; category with no products; very long product names; a product with one variant; sold-out colour; API failure; navigation back to previous filter results.

## Phase 06: Accounts, addresses and shopping bag

Goal: customers can securely establish an account and carry a shopping bag into checkout without losing selections.

### Account tasks

- Implement registration, login, logout, password reset and agreed verification rules. Use Django password hashing and time-limited reset tokens.
- Protect authentication endpoints against excessive attempts. Use non-revealing responses where appropriate and never log passwords or reset tokens.
- Build profile and address management with customer ownership checks. Require essential delivery fields and a valid-format Indian pincode; serviceability is checked separately.

### Bag tasks

- Support a guest bag using product/variant identifiers and quantities only. Treat every browser-provided value as untrusted.
- Persist an authenticated bag on the backend. On login, merge duplicate variants, revalidate quantities and clearly report stock or price changes.
- Allow quantity changes and removal; show backend-calculated subtotals. Preserve the intended checkout destination after login.
- Handle discontinued products, insufficient stock and expired sessions gracefully. Adding to a bag does not guarantee or permanently reserve stock.

### Deliverables and gate

Registration, login, reset, addresses and bag pages work together. Checkout requires authentication. Customers cannot read or alter another account's data, and signing in preserves valid guest selections without creating duplicate lines.

### Verification examples

Guest and account bags contain the same SKU; combined quantity exceeds stock; password reset link expires; two browser tabs update quantities; a customer attempts to access another customer's address ID.

## Phase 07: Checkout, orders and COD

Goal: create accurate orders without overselling or duplicating a purchase when a request is retried.

### Implementation tasks

- Create checkout validation for authenticated user, address, serviceable pincode, published variants and current availability. Resolve shipping and any COD rules on the backend.
- Calculate totals using decimal arithmetic and the agreed rounding/tax rules. Never accept a client-supplied price, shipping charge or payment status as authoritative.
- Use database transactions and appropriate locking for stock allocation. Define on-hand, reserved and available stock consistently.
- Snapshot names, SKUs, unit amounts, totals and delivery address onto the order. Assign an order reference that does not expose customer information.
- Use an idempotency mechanism for repeated checkout submissions. Bind it to the customer and checkout intent; do not reuse it for a changed purchase.
- For COD, confirm eligible orders with payment outstanding. Record later collection separately. Establish release/restock paths for cancellation and returned delivery.
- Expose order history and details with strict ownership permissions. Record status changes for staff troubleshooting.

### State design

Order: pending, confirmed, cancelled or completed. Fulfilment: unfulfilled, packed, shipped, delivered or returned. Payment: pending, paid, failed, partially refunded or refunded. Exact transitions are validated centrally, not accepted as arbitrary admin edits.

### Deliverables and gate

A full COD order can be placed and viewed. Simultaneous purchases of the last unit cannot both succeed. Retrying the same submission yields one order, totals reconcile and cancellation releases stock exactly once.

## Phase 08: Online payment and refunds

Goal: integrate one selected payment provider in test mode while keeping payment verification entirely on the backend.

### Implementation tasks

- Select a provider with the owner and review its current official integration documentation. Build a provider adapter so business logic is not scattered through views.
- Create a pending order and payment attempt, then initiate the provider checkout using server-created amounts and references. Keep all private keys in backend configuration.
- Verify webhook/callback authenticity and match provider order, amount, currency and payment state. A browser success message alone must never mark an order paid.
- Handle duplicate, delayed and out-of-order events. Store event identifiers and apply transitions idempotently; provide reconciliation for interrupted callbacks.
- Define reservation expiry and cleanup. Handle late successful payments after reservation expiry through an explicit fulfil-or-refund/manual-review path.
- Create a permission-controlled refund workflow with amount limits and provider references. Mark refunds completed only after provider confirmation; support partial refunds when order items require them.

### Deliverables

Test-mode payment initiation, verified event handling, customer retry/failure screens, payment attempt history, reconciliation procedure and controlled refund records. Never store raw card details.

### Acceptance gate

Successful, declined, abandoned, duplicate-event and delayed-event scenarios pass. A forged callback is rejected. Refund retries do not issue duplicate refunds and payment records reconcile with provider test data.

### Dependency and boundary

Actual provider selection and test access are required to complete this gate. A mock integration may support earlier development but is not counted as verified payments. Live activation and production credentials are deferred with launch planning.

## Phase 09: Fulfilment, support and exchanges

Goal: support the daily work that follows a purchase, with clear customer status and auditable stock changes.

### Fulfilment and communication

- Provide staff order filters and permitted transitions for packing and dispatch. Capture carrier, tracking reference, tracking URL and dispatch timestamp.
- Start with manual tracking entry if no courier is selected. Do not imply automated delivery updates; add partner APIs only after requirements and credentials are available.
- Prepare order, payment, dispatch, cancellation and return emails. Record delivery attempts and retry failures independently of successful checkout; choose a durable worker/outbox mechanism during implementation.

### Cancellation, return and exchange tasks

- Enforce the agreed cancellation stage and return eligibility rules on the backend. Capture requested items, quantities, reasons and customer-visible status.
- Separate request approval from physical receipt and inspection. Restock only when returned stock is confirmed sellable; record damaged or unavailable stock separately.
- For a size exchange, check and allocate replacement stock explicitly. Link replacement fulfilment to the original order and record any price difference under the agreed policy.
- For refunds, retain a link to the original payment or the approved COD refund method. A return approval is not proof that money was refunded.

### Deliverables and gate

Customers can view tracking and request eligible actions. Staff can process an order through delivery and resolve a return or exchange. Repeated actions do not double-restock or double-refund; unavailable replacement sizes are reported before a promise is made.

### Owner dependency

Approved policies, support contact and dispatch workflow are needed for final customer-facing content. Draft policy text must not be presented as an agreed business commitment.

## Phase 10: Content, testing and build handover

Goal: finish a reviewable application and document precisely what remains before a later deployment phase.

### Catalogue and content

- Validate and import the approximately 100 real designs with all their SKUs. Reconcile stock totals against your inventory, not sample seed values.
- Replace placeholders with accurate product photographs: front, back, fabric detail and relevant colour/fit views. Supplier photographs require usage permission. AI campaign art must not misrepresent products.
- Add approved About, Contact, Shipping, Returns, Privacy and Terms content. Verify price/tax presentation and invoice requirements with the appropriate business adviser.

### Verification

- Run backend tests for ownership, totals, stock contention, idempotency, callbacks and state transitions. Exercise full customer journeys through browser tests.
- Review mobile/desktop layouts, keyboard navigation, form messages, contrast, image loading and slow/error responses. Check public-page metadata and indexing output.
- Review upload validation, authentication throttling, CSRF, access permissions, dependency findings and absence of secrets in frontend bundles or logs.
- Test a clean local setup and migration run. Document a database backup/restore procedure and verify it on local test data; production scheduling belongs to hosting planning.

### Deliverables and gate

Source code, migrations, tests, sample data, product import template, API documentation, local run instructions, operator guide and known-issues list. No unresolved critical defect may permit incorrect charges, unauthorised access or overselling.

### Build complete versus launch ready

The code can be accepted with explicitly documented external dependencies, but launch readiness requires actual product content, approved policies, verified provider integration and later infrastructure setup. Missing photographs or credentials must remain visible blockers rather than being silently replaced with demo content.

## API contract and quality checklist

The endpoint groups below are a proposed contract. Final route names and schemas will be documented during development.

| API group | Responsibility |
| --- | --- |
| /api/v1/auth/ | Register, session login/logout, reset and verification |
| /api/v1/me/ and addresses/ | Current customer profile and owned addresses |
| /api/v1/products/; categories/; collections/ | Published catalogue, filters, pagination and product details |
| /api/v1/cart/ | Read bag, add/update/remove items and guest merge |
| /api/v1/checkout/ | Validate checkout, calculate total and create order |
| /api/v1/orders/ | Owned orders, order details and eligible cancellation |
| /api/v1/payments/ | Initiate payment, verified provider events and status |
| /api/v1/returns/ | Owned return/exchange requests and progress |

### Contract requirements

Document methods, schemas, authentication, pagination, validation errors and idempotency behaviour. Use explicit serializers; protect staff-only actions; avoid exposing internal cost prices, private provider payloads or other customer data.

### Representative release checks

- Last unit, two buyers: only one valid allocation; the other gets a useful stock error.
- Double click or network retry: one purchase intent creates one order.
- Duplicate webhook or cancellation: one financial/stock effect, with a traceable history.
- Tampered prices and another customer's IDs: values rejected or recomputed; access denied.
- Returned item and replacement: inspected stock and allocation remain consistent.
- 100 designs with variants: responsive catalogue queries and no unbounded response payloads.

## Remaining inputs and next steps

These decisions do not prevent starting the foundation and design. They must be resolved before the dependent phase is accepted.

| Decision / input | Needed by | Responsibility |
| --- | --- | --- |
| Category split, sizing and SKU list | Phase 04 | Owner + developer |
| Approve visual direction | Phase 02 gate | Owner |
| Product photographs and descriptions | Phase 10 | Owner |
| Shipping charges, serviceability and COD rules | Phase 07 | Owner; developer implements |
| Tax presentation and invoice requirements | Phase 07 | Owner / accountant |
| Payment provider and test credentials | Phase 08 | Owner; developer integrates |
| Cancellation, return and exchange rules | Phase 09 | Owner |
| Support contact and dispatch process | Phase 09 | Owner |
| Hosting, domain, production providers and costs | Later discussion | Deferred |

### Recommended first development batch

Complete Phase 01's technical decisions, scaffold the two applications, establish the database and build the core Yuvii layout. Then implement a small representative catalogue with variants before importing all products. This exposes sizing and stock issues early.

### Review rhythm

At each phase gate, demonstrate the customer/admin behaviour, review meaningful test evidence and list any unresolved input. Agree any scope change before it expands a later phase. Estimates can be prepared after the initial workspace review; they should distinguish development effort from waiting for content or external accounts.

### Document boundary

This plan covers frontend/backend development and verification only. It does not select a hosting vendor, purchase services, deploy the store or authorise live charges. The next discussion can focus on approving the design or starting Phase 01.

