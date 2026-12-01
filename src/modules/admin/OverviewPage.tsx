import { Link } from 'react-router-dom';
import { AlertTriangle, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { RatingStars } from '@/components/common/RatingStars';
import { ErrorState } from '@/components/common/States';
import { inventoryValue, isLowStock, salesByProduct } from '@/features/analytics/insights';
import { formatINR } from '@/lib/utils';
import { Orbs } from '@/components/brand';
import { useAdminProducts, useSales } from './hooks';
import { PageHeader } from './AdminLayout';

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="rounded-[1.6rem] bg-paper p-4 ring-1 ring-line">
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-2 text-[1.5rem] font-extrabold leading-none tracking-tight">{value}</p>
      {sub && <p className="mt-1.5 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function OverviewPage() {
  const products = useAdminProducts();
  const sales = useSales(30);

  if (products.isError) return <ErrorState error={products.error} onRetry={() => products.refetch()} />;
  const list = products.data ?? [];
  const active = list.filter((p) => p.is_active);
  const low = active.filter((p) => p.stock_qty > 0 && isLowStock(p));
  const out = active.filter((p) => p.stock_qty === 0);
  const inv = inventoryValue(list);
  const s = sales.data ?? [];
  const today = new Date().toDateString();
  const todays = s.filter((x) => new Date(x.sold_at).toDateString() === today);
  const sum = (arr: typeof s, f: (x: (typeof s)[number]) => number) => arr.reduce((a, x) => a + f(x), 0);
  const top = active.filter((p) => p.recommendation_rating >= 4 && p.stock_qty > 0).sort((a, b) => b.recommendation_rating - a.recommendation_rating);
  const best = salesByProduct(s).slice(0, 5);

  return (
    <div className="space-y-4">
      <PageHeader
        kicker={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
        title="Overview"
        actions={
          <Button asChild size="sm">
            <Link to="/admin/products/new">
              <Plus /> Add phone
            </Link>
          </Button>
        }
      />
      {products.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-40 rounded-[2rem]" />
          <div className="grid grid-cols-2 gap-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-24 rounded-[1.6rem]" />
            ))}
          </div>
        </div>
      ) : (
        <>
        <div className="relative overflow-hidden rounded-[2rem] bg-ink p-6 text-white">
          <Orbs className="opacity-60" />
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/50">Sales today</p>
          <p className="mt-3 text-[2.6rem] font-extrabold leading-none tracking-tight">{formatINR(sum(todays, (x) => x.quantity * x.unit_price))}</p>
          <div className="mt-4 flex gap-6 text-sm">
            <span>
              <span className="block text-lg font-bold">{sum(todays, (x) => x.quantity)}</span>
              <span className="text-white/60">phones</span>
            </span>
            <span>
              <span className="block text-lg font-bold text-gold">{formatINR(sum(todays, (x) => x.profit ?? 0))}</span>
              <span className="text-white/60">profit</span>
            </span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
          <Stat label="Last 30 days" value={formatINR(sum(s, (x) => x.quantity * x.unit_price))} sub={`profit ${formatINR(sum(s, (x) => x.profit ?? 0))}`} />
          <Stat label="Stock value (cost)" value={formatINR(inv.atCost)} sub={inv.missingCost ? `${inv.missingCost} phone(s) missing cost` : `potential profit ${formatINR(inv.potentialProfit)}`} />
          <div className="col-span-2 md:col-span-1">
            <Stat label="Active phones" value={active.length} sub={`${out.length} out of stock`} />
          </div>
        </div>
        </>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-brand-red" /> Needs restocking
            </CardTitle>
          </CardHeader>
          <CardContent>
            {low.length + out.length === 0 ? (
              <p className="text-sm text-muted-foreground">All stock levels are healthy.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {[...out, ...low].slice(0, 8).map((p) => (
                  <li key={p.id} className="flex justify-between gap-2">
                    <Link to={`/admin/products/${p.id}`} className="truncate hover:underline">
                      {p.brand_name} {p.model} {p.ram_gb}/{p.storage_gb}
                    </Link>
                    <span className={p.stock_qty === 0 ? 'font-bold text-brand-red' : 'font-bold text-ink'}>{p.stock_qty === 0 ? 'Out' : `${p.stock_qty} left`}</span>
                  </li>
                ))}
              </ul>
            )}
            <Button asChild variant="link" size="sm" className="mt-2 px-0">
              <Link to="/admin/inventory">Open inventory</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Being pushed to customers</CardTitle>
          </CardHeader>
          <CardContent>
            {top.length === 0 ? (
              <p className="text-sm text-muted-foreground">No in-stock phones rated 4★ or more.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {top.slice(0, 8).map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">
                      {p.brand_name} {p.model}
                    </span>
                    <RatingStars rating={p.recommendation_rating} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Top sellers · 30 days</CardTitle>
          </CardHeader>
          <CardContent>
            {best.length === 0 ? (
              <p className="text-sm text-muted-foreground">No sales recorded yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {best.map((b) => (
                  <li key={b.product_id} className="flex justify-between gap-2">
                    <span className="truncate">{b.name}</span>
                    <span className="font-semibold">{b.units} sold</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
