# Architecture

Smart Mobile Store turns the shop owner's pricing and "what to sell" knowledge into a system salespeople can use on their own.

## Stack

React 18 + TypeScript + Vite · Tailwind 3 with the Aitha Communications theme (ported from the shop's WebApp: brand red/blue, Outfit font, centred mobile column with a sticky segmented nav) · Motion · Radix primitives (dialog, switch, label, slot) · React Router · TanStack Query · React Hook Form + Zod · Recharts · Supabase (Postgres, Auth, Storage, Realtime, Edge Functions).

## Security model (the most important design decision)

Confidential data is protected **in the database**, not by hiding it in the UI.

| Data | Where it lives | Who can read |
|---|---|---|
| Specs, selling price, MRP, rating 1–5, stock | `products` | All active staff (salespeople see `is_active` rows only) |
| Purchase cost, minimum price, private reason, notes | `product_confidential` (1:1) | **Admin only** |
| Cost snapshot per sale | `sale_costs` (1:1 with `sales`) | **Admin only** |
| Profit / margin | `product_admin_view`, `sales_admin_view` (`security_invoker`, filtered by `is_admin()`) | **Admin only** |
| Price-change audit, stock movements | `price_change_log`, `stock_movements` | **Admin only** |
| Amazon/Flipkart match + cached price | `online_listings` | All staff read; admin / Edge Function write |
| Own sales | `sales` | Salesperson: own rows; admin: all |

Rules:
- `products` must never get a confidential column. Anything secret goes in a separate admin-only table. Postgres RLS works on rows, not columns, and admins and salespeople both connect as the `authenticated` role, so column grants can't tell them apart.
- Role lives in `profiles.role` and is checked by `SECURITY DEFINER` helpers `is_admin()` / `is_staff()`. Deactivated users (`is_active = false`) fail both checks and see nothing.
- Writes that must be atomic or validated go through RPCs: `adjust_stock()` (admin) and `record_sale()` (staff). `record_sale` enforces stock and the confidential minimum price on the server and never returns the minimum.
- `anon` has no grants at all.
- Realtime publishes only `products` and `online_listings`, never confidential tables.

Verified by `supabase/tests/rls.test.ts`, which runs the real migrations in PGlite (Postgres compiled to WebAssembly) with stubbed Supabase `auth`/`storage` schemas, and runs queries as each role.

## Recommendation engine

`src/features/recommendation/ranking.ts` (pure, unit-tested):

1. **Hard filters**: budget range (inclusive), brand, min RAM/storage/battery/camera, processor text, 5G, text query (every token must match brand/model/model number/variant/memory).
2. **Availability split**: out-of-stock or inactive phones are never ranked as purchase options. They are returned separately and shown dimmed on request.
3. **Sort**: owner rating ↓ → spec value score ↓ (RAM, storage, battery, camera, 5G normalised within the result set) → price ↑ → stock ↓.
4. **Labels**: #1 with rating ≥ 4 = *Top Pick*; other ≥ 4 = *Owner Recommended*; best-spec phone among the rest = *Best Match*; others = *Alternative Option*.

The whole active catalog is fetched once (`useCatalog`) and filtered in memory. A single shop's catalog is only hundreds of rows, so search is instant. Supabase Realtime invalidates the cache when the owner changes anything.

## Online price comparison

- No scraping. Sources, behind the `PriceProvider` interface in `supabase/functions/_shared/providers.ts`:
  - `manual`: the admin checks the listing and enters the price, with a timestamp. Always available.
  - `flipkart_affiliate_api`: Flipkart Affiliate API product lookup by FSN. Needs an approved affiliate ID and token.
  - `amazon_creators_api`: placeholder for the Amazon Associates Creators API, which replaces the deprecated PA-API 5. It reports `not_configured` until it is implemented against Amazon's docs.
- Matching: the admin links the exact platform product id (ASIN/FSN) per brand+model+RAM+storage. `matching.ts` then rejects API results whose title shows a different RAM/storage variant.
- Edge Function `refresh-online-prices` (admin JWT or service role; schedulable via pg_cron). Unconfigured providers leave rows untouched, so manual prices survive. Errors keep the last verified price and record the failure message.
- UI (`comparePrices`): only `status = 'ok'` prices are shown. Prices older than 48 h are flagged "outdated" and excluded from the "our price is lower" verdict. A missing price shows its reason.

## Frontend layout

```
src/
  features/            domain logic + data access, no page UI
    recommendation/    ranking engine
    pricing/           price comparison, profit (profit.ts is admin-only)
    analytics/         sales/inventory aggregations
    catalog/           salesperson-safe queries + realtime hook
    admin-data/        ADMIN-ONLY queries/mutations + Zod product schema
    auth/              AuthProvider, RequireRole, LoginPage
  modules/
    sales/             salesperson UI
    admin/             admin UI (lazy-loaded)
  components/AppShell  shared Aitha layout: header, segmented nav, route transition
  components/ui        themed primitives (button, field, segmented/chip, sheet, …)
  components/common    shared display components
  brand/               logo + brand constants
```

`modules/sales` must never import `features/admin-data`. The admin module is code-split, so salespeople never download it.

## Built in for future versions

- Sales recording (`sales`, `record_sale`) feeds analytics today. Customer requirement history can hang off `sales`.
- Price-change audit log is already recorded by triggers.
- Low-stock thresholds exist per product. Notifications can be a scheduled Edge Function reading `products where stock_qty <= low_stock_threshold`.
- WhatsApp sharing is implemented as a `wa.me` deep link.
- Scheme expiry alerts: add `scheme_ends_at` to `product_confidential`.
- AI recommendations: `rankProducts` already takes structured `Requirements`. An LLM can turn a customer conversation into `Requirements` while ranking stays deterministic and owner-controlled.
