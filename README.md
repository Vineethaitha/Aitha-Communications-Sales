# Smart Mobile Store

Pricing and sales-recommendation platform for a multi-brand smartphone shop.

- The **owner (admin)** manages the catalog, prices, confidential costs, recommendation ratings, inventory and online price links.
- **Salespeople** enter a customer's budget and get in-stock phones ranked by the owner's priorities, with Amazon/Flipkart price comparison, side-by-side compare and sale recording.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the security model, ranking logic and price-source design.

## Setup

Requires Node 18+ and a Supabase project (free tier is fine).

```bash
npm install
cp .env.example .env     # set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
```

### 1. Database

Apply the migrations in `supabase/migrations/` in filename order. Either:

```bash
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

or paste each file into the Supabase SQL Editor and run it. Optionally run `supabase/seed.sql` for a demo catalog. It contains illustrative shop data and no online prices.

### 2. Users

1. In Supabase, go to **Authentication → Sign In / Providers** and turn off **Allow new users to sign up**. Staff accounts are created by the owner only.
2. Go to **Authentication → Users → Add user** and create the owner's and each salesperson's login (tick *Auto confirm*). Every new user starts as an active salesperson.
3. Promote the owner once, in the SQL Editor:
   ```sql
   update public.profiles set role = 'admin', full_name = 'Owner name'
   where id = (select id from auth.users where email = 'owner@example.com');
   ```
   After that, the owner manages roles and deactivates staff from **Admin → Staff**.

### 3. Run

```bash
npm run dev
```

The owner lands on `/admin` and salespeople on `/sales`.

### 4. Online prices (optional automation)

The admin can always enter a price they verified by hand (**Admin → Online prices**, or the product page). To refresh prices automatically from approved APIs:

```bash
npx supabase functions deploy refresh-online-prices
npx supabase secrets set FLIPKART_AFFILIATE_ID=... FLIPKART_AFFILIATE_TOKEN=...
```

- **Flipkart**: needs an approved [Flipkart Affiliate](https://affiliate.flipkart.com/api-docs/) account. Link each product's FSN on its product page. Check the response parser in `supabase/functions/_shared/providers.ts` against the current API reference before relying on it.
- **Amazon**: PA-API 5 is deprecated; its successor is the Amazon Associates **Creators API**. `AmazonCreatorsProvider` is a stub that reports *not configured* until it is implemented against Amazon's docs with your Associates credentials. Until then, Amazon prices are entered manually.

To refresh on a schedule, enable the `pg_cron` and `pg_net` extensions, store the service role key in Vault as `service_role_key`, then:

```sql
select cron.schedule('refresh-online-prices', '0 */6 * * *', $$
  select net.http_post(
    url := 'https://<project-ref>.supabase.co/functions/v1/refresh-online-prices',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')),
    body := '{}'::jsonb);
$$);
```

The function checks auth itself: it accepts only the service role key or an active admin's JWT. If your project uses the newer non-JWT secret keys, deploy with `--no-verify-jwt`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck + production build |
| `npm run typecheck` | `tsc -b` |
| `npm run lint` | ESLint |
| `npm test` | All tests: business logic, UI smoke tests, and RLS/security tests against the real migrations in PGlite |

## Known limitations

- RLS tests run in PGlite with stubbed Supabase `auth`/`storage` schemas. Do a manual check on your real project too: log in as a salesperson and confirm `product_confidential` returns nothing.
- The Amazon API provider isn't implemented yet (see above). The Flipkart provider has not been run against the live API.
- `record_sale` rejects prices below the owner's minimum without revealing it. A salesperson could still narrow the minimum down by trying different prices. Every attempt that succeeds is recorded against their name.
