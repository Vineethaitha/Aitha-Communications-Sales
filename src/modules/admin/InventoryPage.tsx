import { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Segmented } from '@/components/ui/segmented';
import { StockBadge } from '@/components/common/Badges';
import { CardListSkeleton, EmptyState, ErrorState } from '@/components/common/States';
import { isLowStock } from '@/features/analytics/insights';
import type { AdminProduct, StockMovementReason } from '@/types/domain';
import { formatDateTime } from '@/lib/utils';
import { useAdjustStock, useAdminProducts, useStockMovements } from './hooks';
import { PageHeader } from './AdminLayout';

const REASONS: Array<{ value: StockMovementReason; label: string; sign: 1 | -1 }> = [
  { value: 'purchase', label: 'New stock received', sign: 1 },
  { value: 'return', label: 'Customer return', sign: 1 },
  { value: 'adjustment', label: 'Stock count correction', sign: 1 },
  { value: 'damage', label: 'Damaged / lost', sign: -1 },
];

export function InventoryPage() {
  const q = useAdminProducts();
  const [tab, setTab] = useState<'all' | 'low' | 'out'>('all');
  const [target, setTarget] = useState<{ p: AdminProduct; dir: 1 | -1 } | null>(null);

  const rows = useMemo(() => {
    const list = (q.data ?? []).filter((p) => p.is_active);
    if (tab === 'low') return list.filter((p) => p.stock_qty > 0 && isLowStock(p));
    if (tab === 'out') return list.filter((p) => p.stock_qty === 0);
    return list;
  }, [q.data, tab]);

  const lowCount = (q.data ?? []).filter((p) => p.is_active && p.stock_qty > 0 && isLowStock(p)).length;
  const outCount = (q.data ?? []).filter((p) => p.is_active && p.stock_qty === 0).length;

  return (
    <div className="space-y-4">
      <PageHeader kicker="Stock" title="Inventory" description="Every change is recorded in the stock movement log." />
      <Segmented
        layoutId="inventory-tab"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'all', label: 'All' },
          { value: 'low', label: `Low (${lowCount})` },
          { value: 'out', label: `Out (${outCount})` },
        ]}
      />
      {q.isLoading ? (
        <CardListSkeleton />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title={tab === 'all' ? 'No active phones' : 'Nothing here — stock looks healthy'} />
      ) : (
        <ul className="space-y-2">
          {rows.map((p) => (
            <li key={p.id} className="flex items-center gap-2 p-3 rounded-2xl bg-paper ring-1 ring-line">
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold tracking-tight">
                  {p.brand_name} {p.model} <span className="font-normal text-muted-foreground">{p.ram_gb}/{p.storage_gb}GB</span>
                </p>
                <div className="mt-1">
                  <StockBadge qty={p.stock_qty} lowThreshold={p.low_stock_threshold} />
                </div>
              </div>
              <Button size="icon" variant="outline" aria-label={`Remove stock for ${p.model}`} onClick={() => setTarget({ p, dir: -1 })} disabled={p.stock_qty === 0}>
                <Minus />
              </Button>
              <span className="w-9 text-center text-xl font-extrabold tabular-nums">{p.stock_qty}</span>
              <Button size="icon" variant="dark" aria-label={`Add stock for ${p.model}`} onClick={() => setTarget({ p, dir: 1 })}>
                <Plus />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <RecentMovements products={q.data ?? []} />
      {target && <AdjustSheet key={target.p.id + target.dir} product={target.p} dir={target.dir} onClose={() => setTarget(null)} />}
    </div>
  );
}

function AdjustSheet({ product, dir, onClose }: { product: AdminProduct; dir: 1 | -1; onClose: () => void }) {
  const adjust = useAdjustStock();
  const options = REASONS.filter((r) => r.value === 'adjustment' || r.sign === dir);
  const [qty, setQty] = useState('1');
  const [reason, setReason] = useState<StockMovementReason>(options[0].value);
  const [note, setNote] = useState('');
  const n = Number(qty);
  const valid = Number.isInteger(n) && n > 0 && (dir === 1 || n <= product.stock_qty);
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent title={dir === 1 ? 'Add stock' : 'Remove stock'} description={`${product.brand_name} ${product.model} · currently ${product.stock_qty}`}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            adjust.mutate({ productId: product.id, delta: dir * n, reason, note: note || undefined }, { onSuccess: onClose });
          }}
        >
          <div className="space-y-1">
            <Label htmlFor="adj-qty">Quantity</Label>
            <Input id="adj-qty" type="number" inputMode="numeric" min={1} value={qty} onChange={(e) => setQty(e.target.value)} autoFocus />
          </div>
          <div className="space-y-1">
            <Label htmlFor="adj-reason">Reason</Label>
            <NativeSelect id="adj-reason" value={reason} onChange={(e) => setReason(e.target.value as StockMovementReason)}>
              {options.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor="adj-note">Note (optional)</Label>
            <Input id="adj-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Invoice no., supplier…" />
          </div>
          <Button type="submit" className="w-full" size="lg" variant={dir === 1 ? 'dark' : 'default'} loading={adjust.isPending} disabled={!valid}>
            {dir === 1 ? 'Add' : 'Remove'} {valid ? n : ''}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function RecentMovements({ products }: { products: AdminProduct[] }) {
  const q = useStockMovements();
  const name = (id: string) => {
    const p = products.find((x) => x.id === id);
    return p ? `${p.brand_name} ${p.model}` : '—';
  };
  if (!q.data?.length) return null;
  return (
    <section className="space-y-2">
      <h2 className="pt-4 text-xl font-bold tracking-tight">Recent movements</h2>
      <ul className="space-y-2 text-sm">
        {q.data.slice(0, 20).map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-paper ring-1 ring-line">
            <span className="min-w-0">
              <span className="block truncate font-bold">{name(m.product_id)}</span>
              <span className="text-xs text-muted-foreground">
                {m.reason}
                {m.note ? ` · ${m.note}` : ''} · {formatDateTime(m.created_at)}
              </span>
            </span>
            <span className={m.delta > 0 ? 'text-lg font-extrabold text-emerald-700' : 'text-lg font-extrabold text-brand-red'}>
              {m.delta > 0 ? '+' : ''}
              {m.delta}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
