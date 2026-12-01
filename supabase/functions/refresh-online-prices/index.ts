// Supabase Edge Function (Deno): refresh cached Amazon/Flipkart prices from
// configured API providers.
//
// Invocation:
//   * Admin button in the app (user JWT → must be an active admin), or
//   * Scheduled via pg_cron + pg_net with the service role key (see README).
//
// Body: { productIds?: string[] }  — omit to refresh every active product.
import { createClient } from 'npm:@supabase/supabase-js@2.47.10';
import { buildProviders, type ListingInput, type Platform } from '../_shared/providers.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  // --- AuthZ: service role (cron) or an active admin user -------------------
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Unauthorized' }, 401);
  if (token !== serviceKey) {
    const { data: userData, error } = await admin.auth.getUser(token);
    if (error || !userData.user) return json({ error: 'Unauthorized' }, 401);
    const { data: profile } = await admin.from('profiles').select('role, is_active').eq('id', userData.user.id).maybeSingle();
    if (!profile || profile.role !== 'admin' || !profile.is_active) return json({ error: 'Forbidden' }, 403);
  }

  const body = await req.json().catch(() => ({}));
  const productIds: string[] | undefined = Array.isArray(body?.productIds) && body.productIds.length ? body.productIds : undefined;

  // --- Load listings to refresh ---------------------------------------------
  let q = admin
    .from('online_listings')
    .select('id, product_id, platform, external_id, url, products!inner(model, ram_gb, storage_gb, is_active, brands(name))')
    .eq('products.is_active', true);
  if (productIds) q = q.in('product_id', productIds);
  const { data: listings, error } = await q;
  if (error) return json({ error: error.message }, 500);

  const providers = buildProviders(Deno.env);
  const results: Array<{ product_id: string; platform: Platform; status: string; message?: string }> = [];
  let updated = 0;

  for (const row of listings ?? []) {
    // deno-lint-ignore no-explicit-any
    const p: any = row.products;
    const provider = providers[row.platform as Platform];
    const input: ListingInput = {
      platform: row.platform,
      external_id: row.external_id,
      url: row.url,
      brand: p.brands?.name ?? '',
      model: p.model,
      ram_gb: p.ram_gb,
      storage_gb: p.storage_gb,
    };

    if (!provider.isConfigured()) {
      // Leave the row untouched so manually verified prices survive.
      results.push({ product_id: row.product_id, platform: row.platform, status: 'not_configured' });
      continue;
    }

    const r = await provider.fetchPrice(input);
    const now = new Date().toISOString();
    let patch: Record<string, unknown>;
    if (r.status === 'ok') {
      patch = { price: r.price, status: 'ok', status_message: null, checked_at: now, source: provider.source, ...(r.url ? { url: r.url } : {}) };
    } else if (r.status === 'unavailable') {
      patch = { price: null, status: 'unavailable', status_message: r.message, checked_at: now, source: provider.source };
    } else {
      // error / not_configured: keep the last verified price & timestamp (it
      // will be flagged as outdated on its own); just record what went wrong.
      patch = { status_message: `Last refresh failed: ${r.message}` };
    }
    const { error: upErr } = await admin.from('online_listings').update(patch).eq('id', row.id);
    if (!upErr && r.status !== 'error' && r.status !== 'not_configured') updated++;
    results.push({ product_id: row.product_id, platform: row.platform, status: upErr ? 'error' : r.status, message: upErr?.message ?? ('message' in r ? r.message : undefined) });
  }

  return json({ checked: listings?.length ?? 0, updated, results });
});
