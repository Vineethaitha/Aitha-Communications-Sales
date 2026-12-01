import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ExternalLink, Info, RefreshCw } from 'lucide-react';
import { toast } from '@/lib/toast';
import { fetchListings, markListingUnavailable, refreshOnlinePrices, saveListing } from '@/features/admin-data/adminService';
import { useCatalog } from '@/features/catalog/hooks';
import { comparePrices, PLATFORM_LABEL, PLATFORMS } from '@/features/pricing/priceComparison';
import type { AdminProduct, OnlineListing, OnlinePlatform } from '@/types/domain';
import { qk } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/input';
import { CardListSkeleton, ErrorState } from '@/components/common/States';
import { cn, formatINR, timeAgo, toNum } from '@/lib/utils';
import { useInvalidateCatalog } from './hooks';
import { PageHeader } from './AdminLayout';

const ID_LABEL: Record<OnlinePlatform, string> = { amazon: 'ASIN', flipkart: 'FSN (product id)' };
const URL_HINT: Record<OnlinePlatform, string> = { amazon: 'https://www.amazon.in/dp/…', flipkart: 'https://www.flipkart.com/…' };

export function OnlinePricesPage() {
  const catalog = useCatalog();
  const invalidate = useInvalidateCatalog();
  const [filter, setFilter] = useState<'all' | 'missing' | 'stale' | 'online_cheaper'>('all');

  const refresh = useMutation({
    mutationFn: () => refreshOnlinePrices(),
    onSuccess: (r) => {
      invalidate();
      const notConfigured = r.results.filter((x) => x.status === 'not_configured').length;
      toast.success(`Checked ${r.checked} listing(s), updated ${r.updated}.${notConfigured ? ` ${notConfigured} skipped: API provider not configured.` : ''}`);
    },
    onError: (e: Error) => toast.error(`Refresh failed: ${e.message}`),
  });

  const rows = useMemo(() => {
    const list = (catalog.data ?? []).map((p) => ({ p, c: comparePrices(p.selling_price, p.online_listings) }));
    switch (filter) {
      case 'missing':
        return list.filter(({ c }) => c.platforms.some((x) => !x.hasPrice));
      case 'stale':
        return list.filter(({ c }) => c.platforms.some((x) => x.isStale));
      case 'online_cheaper':
        return list.filter(({ c }) => c.verdict === 'online_cheaper');
      default:
        return list;
    }
  }, [catalog.data, filter]);

  return (
    <div className="space-y-4">
      <PageHeader
        kicker="Amazon · Flipkart"
        title="Online prices"
        actions={
          <Button variant="dark" size="sm" onClick={() => refresh.mutate()} loading={refresh.isPending}>
            {!refresh.isPending && <RefreshCw />} Refresh
          </Button>
        }
      />
      <div className="flex gap-2 rounded-2xl bg-brand-blue/[0.07] p-4 text-sm text-ink ring-1 ring-brand-blue/15">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" />
        <p>
          Prices come only from approved sources: the Amazon Associates Creators API, the Flipkart Affiliate API (once credentials are configured — see README), or a price you check on the website yourself and enter here.
          Nothing is scraped or estimated. Prices older than 48 hours are marked outdated.
        </p>
      </div>
      <NativeSelect className="sm:w-64" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label="Filter">
        <option value="all">All phones</option>
        <option value="missing">Missing a price</option>
        <option value="stale">Outdated prices</option>
        <option value="online_cheaper">Cheaper online</option>
      </NativeSelect>
      {catalog.isLoading ? (
        <CardListSkeleton />
      ) : catalog.isError ? (
        <ErrorState error={catalog.error} onRetry={() => catalog.refetch()} />
      ) : (
        <ul className="space-y-2">
          {rows.map(({ p, c }) => (
            <li key={p.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center rounded-2xl bg-paper ring-1 ring-line">
              <Link to={`/admin/products/${p.id}`} className="min-w-0 flex-1 hover:underline">
                <p className="truncate font-bold tracking-tight">
                  {p.brand_name} {p.model} <span className="font-normal text-muted-foreground">{p.ram_gb}/{p.storage_gb}GB</span>
                </p>
                <p className="text-sm">Shop {formatINR(p.selling_price)}</p>
              </Link>
              <div className="flex gap-4 text-sm">
                {c.platforms.map((x) => (
                  <div key={x.platform} className={cn('w-28', x.isStale && 'opacity-60')}>
                    <p className="text-xs text-muted-foreground">{PLATFORM_LABEL[x.platform]}</p>
                    <p className={cn('font-extrabold tracking-tight', x.difference != null && x.difference < 0 && 'text-brand-red')}>{x.price != null ? formatINR(x.price) : '—'}</p>
                    <p className="text-[11px] text-muted-foreground">{x.hasPrice ? timeAgo(x.checkedAt) : x.statusMessage}</p>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Per-product editor used inside the product form. */
export function ListingsEditor({ product }: { product: AdminProduct }) {
  const q = useQuery({ queryKey: qk.listings(product.id), queryFn: () => fetchListings(product.id) });
  if (q.isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  return (
    <div className="space-y-4">
      {PLATFORMS.map((pl) => (
        <PlatformRow key={pl} product={product} platform={pl} listing={q.data?.find((l) => l.platform === pl)} />
      ))}
    </div>
  );
}

function PlatformRow({ product, platform, listing }: { product: AdminProduct; platform: OnlinePlatform; listing?: OnlineListing }) {
  const invalidate = useInvalidateCatalog();
  const [externalId, setExternalId] = useState(listing?.external_id ?? '');
  const [url, setUrl] = useState(listing?.url ?? '');
  const [price, setPrice] = useState('');
  const urlOk = !url || /^https:\/\//i.test(url);

  const save = useMutation({
    mutationFn: () => saveListing(product.id, platform, { external_id: externalId.trim() || null, url: url.trim() || null, verifiedPrice: toNum(price) }),
    onSuccess: () => {
      toast.success(`${PLATFORM_LABEL[platform]} listing saved`);
      setPrice('');
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const unavailable = useMutation({
    mutationFn: () => markListingUnavailable(product.id, platform),
    onSuccess: () => {
      toast.success(`Marked as not sold on ${PLATFORM_LABEL[platform]}`);
      invalidate();
    },
  });

  return (
    <div className="space-y-3 rounded-2xl bg-wash p-4 ring-1 ring-line">
      <div className="flex items-center justify-between">
        <p className="font-bold">{PLATFORM_LABEL[platform]}</p>
        <p className="text-xs text-muted-foreground">
          {listing?.price != null && listing.status === 'ok' ? (
            <>
              {formatINR(listing.price)} · {listing.source === 'manual' ? 'verified by you' : 'via API'} · {timeAgo(listing.checked_at)}
            </>
          ) : (
            listing?.status_message ?? 'No price yet'
          )}
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-[140px_1fr]">
        <div className="space-y-1">
          <Label htmlFor={`${platform}-id`} className="text-xs">
            {ID_LABEL[platform]}
          </Label>
          <Input id={`${platform}-id`} value={externalId} onChange={(e) => setExternalId(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${platform}-url`} className="text-xs">
            Listing URL
          </Label>
          <div className="flex gap-1">
            <Input id={`${platform}-url`} value={url} placeholder={URL_HINT[platform]} onChange={(e) => setUrl(e.target.value)} />
            {url && urlOk && (
              <Button asChild variant="ghost" size="icon">
                <a href={url} target="_blank" rel="noopener noreferrer" aria-label="Open listing">
                  <ExternalLink />
                </a>
              </Button>
            )}
          </div>
          {!urlOk && <p className="px-1 text-xs font-semibold text-brand-red">URL must start with https://</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <Label htmlFor={`${platform}-price`} className="text-xs">
            Price you just verified ₹ (optional)
          </Label>
          <Input id={`${platform}-price`} className="w-40" type="number" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
        </div>
        <Button type="button" size="sm" variant="dark" onClick={() => save.mutate()} loading={save.isPending} disabled={!urlOk}>
          Save
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => unavailable.mutate()}>
          Not sold there
        </Button>
      </div>
    </div>
  );
}
