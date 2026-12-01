import { Link } from 'react-router-dom';
import { GitCompareArrows, X } from 'lucide-react';
import { useCatalog } from '@/features/catalog/hooks';
import { comparePrices, PLATFORM_LABEL } from '@/features/pricing/priceComparison';
import { Button } from '@/components/ui/button';
import { ProductImage } from '@/components/common/ProductImage';
import { RatingStars } from '@/components/common/RatingStars';
import { StockBadge } from '@/components/common/Badges';
import { EmptyState, ErrorState, CardListSkeleton } from '@/components/common/States';
import { cn, formatINR } from '@/lib/utils';
import { PageHeader } from '@/components/AppShell';
import type { Product } from '@/types/domain';
import { useCompare } from './compareStore';

type Row = { label: string; value: (p: Product) => string | number | null; best?: 'max' | 'min' };

const ROWS: Row[] = [
  { label: 'Price', value: (p) => p.selling_price, best: 'min' },
  { label: 'MRP', value: (p) => p.mrp },
  { label: 'RAM (GB)', value: (p) => p.ram_gb, best: 'max' },
  { label: 'Storage (GB)', value: (p) => p.storage_gb, best: 'max' },
  { label: 'Processor', value: (p) => p.processor },
  { label: 'Display', value: (p) => p.display },
  { label: 'Battery (mAh)', value: (p) => p.battery_mah, best: 'max' },
  { label: 'Camera (MP)', value: (p) => p.main_camera_mp, best: 'max' },
  { label: 'Camera details', value: (p) => p.camera_details },
  { label: '5G', value: (p) => (p.has_5g ? 'Yes' : 'No') },
];

export function ComparePage() {
  const { ids, remove, clear } = useCompare();
  const catalog = useCatalog();

  if (catalog.isLoading) return <CardListSkeleton count={2} />;
  if (catalog.isError) return <ErrorState error={catalog.error} onRetry={() => catalog.refetch()} />;

  const items = ids.map((id) => catalog.data?.find((p) => p.id === id)).filter((p): p is Product => !!p);

  if (items.length < 2)
    return (
      <EmptyState
        icon={<GitCompareArrows className="h-10 w-10" />}
        title={items.length === 0 ? 'Nothing to compare yet' : 'Add one more phone'}
        description="Tap + on any phone in the results to add it here (up to 4)."
        action={
          <Button asChild>
            <Link to="/sales">Find phones</Link>
          </Button>
        }
      />
    );

  const bestOf = (row: Row) => {
    if (!row.best) return null;
    const vals = items.map(row.value).filter((v): v is number => typeof v === 'number');
    if (vals.length < 2) return null;
    return row.best === 'max' ? Math.max(...vals) : Math.min(...vals);
  };

  return (
    <div className="space-y-3">
      <PageHeader
        kicker="Side by side"
        title={`Compare ${items.length}`}
        actions={
          <Button variant="outline" size="sm" onClick={clear}>
            Clear
          </Button>
        }
      />
      <div className="no-scrollbar -mx-5 overflow-x-auto px-5">
        <table className="w-full min-w-[480px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 w-28 bg-wash" />
              {items.map((p) => (
                <th key={p.id} className="min-w-[140px] p-2 text-left align-top font-normal">
                  <div className="relative space-y-1.5 rounded-[1.4rem] bg-paper p-2 ring-1 ring-line">
                    <button onClick={() => remove(p.id)} className="absolute right-1.5 top-1.5 z-10 grid h-7 w-7 place-items-center rounded-full bg-ink text-white" aria-label={`Remove ${p.model}`}>
                      <X className="h-3.5 w-3.5" />
                    </button>
                    <ProductImage path={p.image_path} alt={p.model} className="h-24 w-full" />
                    <Link to={`/sales/product/${p.id}`} className="block font-bold leading-tight tracking-tight hover:underline">
                      {p.brand_name} {p.model}
                    </Link>
                    <RatingStars rating={p.recommendation_rating} />
                    <StockBadge qty={p.stock_qty} lowThreshold={p.low_stock_threshold} />
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => {
              const best = bestOf(row);
              return (
                <tr key={row.label} className="border-b border-line">
                  <th scope="row" className="sticky left-0 z-10 bg-wash p-2 text-left text-xs font-semibold text-muted-foreground">
                    {row.label}
                  </th>
                  {items.map((p) => {
                    const v = row.value(p);
                    const isBest = best != null && v === best;
                    return (
                      <td key={p.id} className={cn('p-2 font-medium', isBest && 'font-extrabold text-emerald-700')}>
                        {v == null ? '—' : row.label === 'Price' || row.label === 'MRP' ? formatINR(Number(v)) : v}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {(['amazon', 'flipkart'] as const).map((platform) => (
              <tr key={platform} className="border-b border-line">
                <th scope="row" className="sticky left-0 z-10 bg-wash p-2 text-left text-xs font-semibold text-muted-foreground">
                  {PLATFORM_LABEL[platform]}
                </th>
                {items.map((p) => {
                  const c = comparePrices(p.selling_price, p.online_listings).platforms.find((x) => x.platform === platform)!;
                  return (
                    <td key={p.id} className={cn('p-2', c.isStale && 'opacity-60')}>
                      {c.price != null ? formatINR(c.price) : '—'}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
