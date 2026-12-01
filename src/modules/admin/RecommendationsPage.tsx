import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import { RatingInput } from '@/components/common/RatingStars';
import { NativeSelect } from '@/components/ui/input';
import { CardListSkeleton, EmptyState, ErrorState } from '@/components/common/States';
import { quickUpdateConfidential } from '@/features/admin-data/adminService';
import { RECOMMENDATION_REASON_LABELS } from '@/types/domain';
import { formatINR } from '@/lib/utils';
import { useAdminProducts, useInvalidateCatalog, useQuickUpdate } from './hooks';
import { PageHeader } from './AdminLayout';

/** Fast bulk editing of ratings — the owner's main lever over what gets sold. */
export function RecommendationsPage() {
  const q = useAdminProducts();
  const update = useQuickUpdate();
  const invalidate = useInvalidateCatalog();
  const reason = useMutation({
    mutationFn: (a: { id: string; reason: string | null }) => quickUpdateConfidential(a.id, { recommendation_reason: a.reason }),
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });
  const [band, setBand] = useState('');

  const rows = useMemo(() => {
    const list = (q.data ?? []).filter((p) => p.is_active);
    const [lo, hi] = band ? band.split('-').map(Number) : [0, Infinity];
    return list.filter((p) => p.selling_price >= lo && p.selling_price <= (hi || Infinity)).sort((a, b) => a.selling_price - b.selling_price);
  }, [q.data, band]);

  return (
    <div>
      <PageHeader kicker="What to sell" title="Recommend" description="Set how strongly salespeople should push each phone. Grouped by price so you can rank phones that compete for the same budget." />
 <NativeSelect className="mb-4 sm:w-60" value={band} onChange={(e) => setBand(e.target.value)} aria-label="Price band">
        <option value="">All prices</option>
        <option value="0-10000">Under ₹10k</option>
        <option value="10000-15000">₹10–15k</option>
        <option value="15000-20000">₹15–20k</option>
        <option value="20000-30000">₹20–30k</option>
        <option value="30000-50000">₹30–50k</option>
        <option value="50000-0">₹50k+</option>
      </NativeSelect>
      {q.isLoading ? (
        <CardListSkeleton />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No active phones in this range" />
      ) : (
        <ul className="space-y-2">
          {rows.map((p) => (
            <li key={p.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center rounded-2xl bg-paper ring-1 ring-line">
              <div className="min-w-0 flex-1">
                <Link to={`/admin/products/${p.id}`} className="font-bold tracking-tight hover:underline">
                  {p.brand_name} {p.model} <span className="font-normal text-muted-foreground">{p.ram_gb}/{p.storage_gb}GB</span>
                </Link>
                <p className="text-sm text-muted-foreground">
                  {formatINR(p.selling_price)} · margin {p.margin_pct != null ? `${p.margin_pct}%` : '—'} · stock {p.stock_qty}
                </p>
              </div>
              <RatingInput value={p.recommendation_rating} onChange={(v) => update.mutate({ id: p.id, patch: { recommendation_rating: v } }, { onSuccess: () => toast.success(`${p.model} → ${v}★`) })} />
              <NativeSelect className="sm:w-56" value={p.recommendation_reason ?? ''} onChange={(e) => reason.mutate({ id: p.id, reason: e.target.value || null })} aria-label={`Private reason for ${p.model}`}>
                <option value="">Private reason…</option>
                {Object.entries(RECOMMENDATION_REASON_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </NativeSelect>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
