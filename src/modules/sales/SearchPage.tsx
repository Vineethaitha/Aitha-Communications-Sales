import { useDeferredValue, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useBrands, useCatalog } from '@/features/catalog/hooks';
import { rankProducts, type Requirements } from '@/features/recommendation/ranking';
import { Button } from '@/components/ui/button';
import { Field, Input, NativeSelect } from '@/components/ui/input';
import { Chip, Kicker } from '@/components/ui/segmented';
import { riseIn } from '@/components/motion';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { CardListSkeleton, EmptyState, ErrorState } from '@/components/common/States';
import { toNum } from '@/lib/utils';
import { ProductCard } from './ProductCard';
import { activeFilterCount, BUDGET_PRESETS, paramsToRequirements, requirementsToParams } from './searchParams';

type Req = ReturnType<typeof paramsToRequirements>;

const RAM_OPTIONS = [4, 6, 8, 12, 16];
const STORAGE_OPTIONS = [64, 128, 256, 512];
const BATTERY_OPTIONS = [4000, 5000, 6000];
const CAMERA_OPTIONS = [12, 48, 50, 64, 108, 200];

export function SearchPage() {
  const [sp, setSp] = useSearchParams();
  const req = paramsToRequirements(sp);
  const update = (patch: Partial<Req>) => setSp(requirementsToParams({ ...req, ...patch }), { replace: true });

  const catalog = useCatalog();
  const brands = useBrands();
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Keep typing responsive even on low-end phones.
  const deferredReq = useDeferredValue(req);
  const reqKey = sp.toString();
  const result = useMemo(
    () => (catalog.data ? rankProducts(catalog.data, deferredReq) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalog.data, reqKey],
  );

  const filterCount = activeFilterCount(req);
  const hasAnyCriteria = req.minBudget != null || req.maxBudget != null || !!req.query || (req.brandIds?.length ?? 0) > 0 || filterCount > 0;

  return (
    <div className="space-y-4">
      {/* Budget — the primary input */}
      <section aria-labelledby="budget-h">
        <Kicker>Customer budget</Kicker>
        <h1 id="budget-h" className="mt-1 text-[2.1rem] font-extrabold leading-none tracking-tight">
          Find the right phone
        </h1>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Field label="Min budget" prefix="₹" inputMode="numeric" type="number" min={0} value={req.minBudget ?? ''} onChange={(e) => update({ minBudget: toNum(e.target.value) })} />
          <Field label="Max budget" prefix="₹" inputMode="numeric" type="number" min={0} value={req.maxBudget ?? ''} onChange={(e) => update({ maxBudget: toNum(e.target.value) })} />
        </div>
        <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5">
          {BUDGET_PRESETS.map((b) => {
            const active = req.minBudget === b.min && req.maxBudget === b.max;
            return (
              <Chip key={b.label} active={active} onClick={() => update(active ? { minBudget: null, maxBudget: null } : { minBudget: b.min, maxBudget: b.max })}>
                {b.label}
              </Chip>
            );
          })}
        </div>
      </section>

      {/* Search + filters */}
      <div className="flex gap-2">
        <Field className="flex-1" label="Search name, brand or model no." icon={<Search size={18} />} type="search" value={req.query ?? ''} onChange={(e) => update({ query: e.target.value })} />
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => setFiltersOpen(true)}
          className="relative grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-ink text-white"
          aria-label="Filters"
        >
          <SlidersHorizontal size={20} />
          {filterCount > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-brand-red px-1 text-xs font-bold text-white ring-2 ring-wash">{filterCount}</span>}
        </motion.button>
      </div>

      {/* Quick brand chips */}
      {brands.data && brands.data.length > 0 && (
        <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5" role="group" aria-label="Brands">
          {brands.data.map((b) => {
            const active = !!req.brandIds?.includes(b.id);
            return (
              <Chip key={b.id} active={active} onClick={() => update({ brandIds: active ? req.brandIds!.filter((x) => x !== b.id) : [...(req.brandIds ?? []), b.id] })}>
                {b.name}
              </Chip>
            );
          })}
        </div>
      )}

      {/* Results */}
      {catalog.isLoading ? (
        <CardListSkeleton />
      ) : catalog.isError ? (
        <ErrorState error={catalog.error} onRetry={() => catalog.refetch()} />
      ) : result && result.available.length === 0 && (!req.showOutOfStock || result.outOfStock.length === 0) ? (
        <EmptyState
          title="No phones in stock match"
          description={result.outOfStock.length > 0 ? `${result.outOfStock.length} matching phone(s) are out of stock.` : 'Try widening the budget or removing a filter.'}
          action={
            hasAnyCriteria && (
              <Button variant="outline" size="sm" onClick={() => setSp(new URLSearchParams(), { replace: true })}>
                <X /> Clear all
              </Button>
            )
          }
        />
      ) : result ? (
        <section aria-live="polite" className="space-y-3">
          <p className="px-1 text-sm text-muted-foreground">
            <span className="font-bold text-ink">{result.available.length}</span> phone{result.available.length === 1 ? '' : 's'} in stock · ranked by owner recommendation
          </p>
          <ul className="space-y-2">
            <AnimatePresence initial={false}>
              {result.available.map((r, i) => (
                <motion.li key={r.product.id} layout {...riseIn(i)} exit={{ opacity: 0, scale: 0.97 }}>
                  <ProductCard product={r.product} label={r.label} rank={r.rank} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {result.outOfStock.length > 0 && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <p className="px-1 text-sm font-medium text-muted-foreground">{result.outOfStock.length} out of stock (not for sale now)</p>
                <Button variant="link" size="sm" onClick={() => update({ showOutOfStock: !req.showOutOfStock })}>
                  {req.showOutOfStock ? 'Hide' : 'Show'}
                </Button>
              </div>
              {req.showOutOfStock && (
                <div className="space-y-2">
                  {result.outOfStock.map((p) => (
                    <ProductCard key={p.id} product={p} dimmed />
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      ) : null}

      <FilterSheet open={filtersOpen} onOpenChange={setFiltersOpen} req={req} onApply={(patch) => update(patch)} />
    </div>
  );
}

function FilterSheet({ open, onOpenChange, req, onApply }: { open: boolean; onOpenChange: (o: boolean) => void; req: Req; onApply: (p: Partial<Requirements>) => void }) {
  const sel = (value: number | null | undefined, options: number[], unit: string, key: keyof Requirements, label: string) => (
    <div className="space-y-1">
      <Label htmlFor={`f-${key}`}>{label}</Label>
      <NativeSelect id={`f-${key}`} value={value ?? ''} onChange={(e) => onApply({ [key]: toNum(e.target.value) })}>
        <option value="">Any</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
            {unit}+
          </option>
        ))}
      </NativeSelect>
    </div>
  );
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent title="Filters" description="Only phones meeting every filter are shown">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {sel(req.minRamGb, RAM_OPTIONS, ' GB', 'minRamGb', 'RAM')}
            {sel(req.minStorageGb, STORAGE_OPTIONS, ' GB', 'minStorageGb', 'Storage')}
            {sel(req.minBatteryMah, BATTERY_OPTIONS, ' mAh', 'minBatteryMah', 'Battery')}
            {sel(req.minCameraMp, CAMERA_OPTIONS, ' MP', 'minCameraMp', 'Main camera')}
          </div>
          <div className="space-y-1">
            <Label htmlFor="f-cpu">Processor contains</Label>
            <Input id="f-cpu" placeholder="e.g. Snapdragon, Dimensity" value={req.processorQuery ?? ''} onChange={(e) => onApply({ processorQuery: e.target.value })} />
          </div>
          <label className="flex items-center justify-between rounded-2xl p-4 ring-1 ring-line">
            <span className="font-semibold">5G only</span>
            <Switch checked={!!req.require5g} onCheckedChange={(v) => onApply({ require5g: v })} />
          </label>
          <div className="flex gap-2 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => onApply({ minRamGb: null, minStorageGb: null, minBatteryMah: null, minCameraMp: null, processorQuery: '', require5g: false })}
            >
              Reset
            </Button>
            <Button variant="dark" className="flex-1" onClick={() => onOpenChange(false)}>
              Show results
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
