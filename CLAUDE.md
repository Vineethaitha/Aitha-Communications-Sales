# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev                                   # Vite dev server (needs .env with Supabase URL + anon key)
npm run build                                 # tsc -b && vite build
npm run typecheck                             # tsc -b
npm run lint                                  # eslint .
npm test                                      # vitest run — all tests
npx vitest run src/features/recommendation    # one directory
npx vitest run supabase/tests/rls.test.ts -t "salesperson"   # one file, filtered by test name
```

Run `npm test` after touching anything in `supabase/migrations/`. The RLS tests apply every migration in filename order to an in-process PGlite Postgres (`supabase/tests/harness.ts` stubs Supabase's `auth` schema, `auth.uid()`, the `anon`/`authenticated` roles, `storage` and the realtime publication). `asUser(db, userId, fn)` runs queries the way PostgREST would for that user. PGlite has no extensions such as pgcrypto; use the built-in `gen_random_uuid()`.

Vitest has its own config (`vitest.config.ts`). Don't merge it into `vite.config.ts`: Vitest 2 bundles Vite 5, and sharing the React plugin with Vite 6 breaks typechecking. Node is 18, so don't upgrade to Vite 7 or Tailwind 4 without upgrading Node.

## Architecture

Read `docs/ARCHITECTURE.md` for the full design. The rules most likely to be broken by accident:

**Confidential data is enforced by RLS, never by UI.** Purchase cost, minimum selling price, private recommendation reason and admin notes live only in `product_confidential` (admin-only RLS). Sale cost snapshots live in `sale_costs`. Never add confidential columns to `products`, `sales` or `online_listings`: admin and salesperson both use the `authenticated` Postgres role, so column grants can't separate them. Use a separate 1:1 table with an `is_admin()` policy. Add an RLS test for any new confidential data.

**Module boundary.** `src/modules/sales/*` and `src/features/catalog/*` may only read salesperson-safe tables (`products`, `brands`, `online_listings`, own `sales`). Admin-only data access is in `src/features/admin-data/adminService.ts` and is imported only from `src/modules/admin/*`. `src/features/pricing/profit.ts` `estimateProfit` is admin-only. The admin module is lazy-loaded in `App.tsx` so salespeople never download it.

**Ranking.** `rankProducts()` in `src/features/recommendation/ranking.ts` sorts by owner `recommendation_rating` first, not price. Out-of-stock and inactive phones are never in `available`. Keep it pure and covered by `ranking.test.ts`.

**Data flow.** The salesperson app fetches the whole active catalog once (`useCatalog`, query key `qk.catalog`) and filters/ranks in memory. Search state lives in URL params (`modules/sales/searchParams.ts`). `useCatalogRealtime()` subscribes to `products` and `online_listings` changes and invalidates queries, so owner edits show up immediately. Query keys are centralised in `src/lib/queryClient.ts`. After admin mutations, call `useInvalidateCatalog()`.

**Server-side operations.** Stock changes go through the `adjust_stock()` RPC and sales through `record_sale()`, never direct writes. Both are `SECURITY DEFINER`, check the role, and write a `stock_movements` row. Price changes are audited automatically by triggers into `price_change_log`. Every `products` insert auto-creates its `product_confidential` row (trigger), so admin code always `update`s it.

**Online prices must never be fabricated.** Only `online_listings` rows with `status = 'ok'` and a price are displayed (`comparePrices()`). Prices older than 48 h are flagged and excluded from the verdict. Sources are pluggable `PriceProvider`s in `supabase/functions/_shared/providers.ts`, used by the `refresh-online-prices` Edge Function (Deno; `supabase/functions` is excluded from ESLint and tsc but tested via Vitest in `supabase/tests/providers.test.ts`). A provider that isn't configured must leave rows untouched, so admin-entered manual prices survive. On API errors, keep the last verified price. No scraping. The Amazon provider is an intentional stub until it is implemented against the Creators API (PA-API 5 is deprecated). Seed data must not contain online prices.

**Schema changes** go in a new timestamped file in `supabase/migrations/`. Don't edit applied migrations. Keep `src/types/domain.ts` in sync by hand (there are no generated types).

## UI theme and layout

The look and layout are ported from the sibling app `../Aitha-Communications-WebApp`, the shop's giveaway site. Match it when adding UI:

- **Tokens.** These names are the same as the WebApp's: `brand-red`, `brand-blue` (plus `-deep`), `ink`, `line`, `paper`, `wash`, `night`, `gold` in `tailwind.config.ts`, and the font is Outfit. The shadcn-style CSS variables in `src/index.css` are remapped to that palette. Brand hex values must stay in sync across `tailwind.config.ts`, `src/index.css` and `src/brand/brand.ts`. This app is on Tailwind 3 (Node 18), not the WebApp's Tailwind 4, so tokens are in the config file instead of `@theme`.
- **Layout.** `src/components/AppShell.tsx` provides the centred mobile column (`max-w-md`; admin widens to `md:max-w-3xl`), the frosted sticky header with `LogoLockup`, the sticky `SegmentedNav` (sliding pill, `layoutId`) as the main navigation (no sidebars or bottom navs), and a route transition. Page titles use `PageHeader` (a `Kicker` above an extrabold heading).
- **Patterns.** List rows are `rounded-2xl bg-paper ring-1 ring-line`. Cards are `rounded-[1.75rem]`. Empty states are `rounded-[2rem]` with a dashed border. Toggles use `Chip`, where active is ink. The primary CTA is `Button` (red with glow and shine). `variant="dark"` is the secondary strong action. Bottom sheets (`ui/sheet.tsx`) close when dragged down by the handle. Loading uses `Loading` (a ring around the logo) and the `.skeleton` shimmer. Toasts come from `@/lib/toast` (`toast`, `toast.success`, `toast.error`), not sonner.
- **Motion.** Use `motion/react` with `MotionConfig reducedMotion="user"` in `main.tsx`. Use `riseIn(i)` for list entrances and `SplitWords` for display headlines.
- **No i18n.** The WebApp's language system (en/te/hi, LanguagePicker, Telugu/Devanagari fonts) was intentionally not ported. This app is English-only.

Money is formatted with `formatINR` (en-IN, no decimals).
