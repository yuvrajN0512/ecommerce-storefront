# Yuvii storefront preview

Responsive React and TypeScript storefront for the approved Yuvii desktop/mobile design. This is a customer-facing preview, not a live store. It uses six clearly identified sample products and locally saved bag selections. Accounts, stock checks, orders, manual and online payment are intentionally unavailable until the Django backend is built and integrated.

## Run locally

```powershell
npm install
npm run dev
```

Open the local address shown by Vite. Run `npm run typecheck`, `npm run lint`, and `npm run build` to verify the project.

## Configuration

Copy `.env.example` to `.env.local` if needed. `VITE_DATA_SOURCE=mock` uses sample catalogue data in `src/features/catalog/mock-products.ts`. `VITE_DATA_SOURCE=api` requests `GET /api/v1/products/` from the configured `VITE_API_BASE_URL` and expects `{ "results": Product[] }`. The Django response contract still needs to be agreed. Switching the data source does **not** enable account or checkout features.

The chosen Vite setup serves client-rendered routes. Before launch, decide a production rendering strategy for crawlable public catalogue pages, product metadata, and sitemap generation. This prototype uses `noindex` so sample products cannot be indexed as real Yuvii stock.

## Imagery and references

The sage campaign and category imagery are generated concept assets; they are not photographs of Yuvii's inventory. The sample white T-shirt stock photograph is [mockupbee on Pexels](https://www.pexels.com/photo/white-t-shirt-on-white-surface-12039633/) and is marked as sample imagery. Replace all development imagery, names, prices, sizes and stock states with verified Yuvii catalogue content before launch. UNIQLO India and Bewakoof informed category navigation and campaign composition; no source site assets were copied.

## Current experience

The homepage, Men/Women/Kids category browsing, URL-driven search and filters, product details, size selection, bag updates, and account preview are functional. The bag is saved in this browser only. No customer or financial data is collected.
