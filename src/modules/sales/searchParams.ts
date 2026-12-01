import type { Requirements } from '@/features/recommendation/ranking';

/** Search state lives in the URL so Back from a product returns to the same results. */
export function paramsToRequirements(sp: URLSearchParams): Requirements & { showOutOfStock: boolean } {
  const n = (k: string) => {
    const v = sp.get(k);
    return v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v);
  };
  return {
    query: sp.get('q') ?? '',
    minBudget: n('min'),
    maxBudget: n('max'),
    brandIds: sp.getAll('brand'),
    minRamGb: n('ram'),
    minStorageGb: n('storage'),
    processorQuery: sp.get('cpu') ?? '',
    minBatteryMah: n('battery'),
    minCameraMp: n('camera'),
    require5g: sp.get('5g') === '1',
    showOutOfStock: sp.get('oos') === '1',
  };
}

export function requirementsToParams(r: Requirements & { showOutOfStock?: boolean }): URLSearchParams {
  const sp = new URLSearchParams();
  const set = (k: string, v: unknown) => {
    if (v != null && v !== '' && v !== false) sp.set(k, String(v));
  };
  set('q', r.query?.trim());
  set('min', r.minBudget);
  set('max', r.maxBudget);
  (r.brandIds ?? []).forEach((b) => sp.append('brand', b));
  set('ram', r.minRamGb);
  set('storage', r.minStorageGb);
  set('cpu', r.processorQuery?.trim());
  set('battery', r.minBatteryMah);
  set('camera', r.minCameraMp);
  if (r.require5g) sp.set('5g', '1');
  if (r.showOutOfStock) sp.set('oos', '1');
  return sp;
}

export const BUDGET_PRESETS: Array<{ label: string; min: number | null; max: number | null }> = [
  { label: 'Under ₹10k', min: null, max: 10000 },
  { label: '₹10–15k', min: 10000, max: 15000 },
  { label: '₹15–20k', min: 15000, max: 20000 },
  { label: '₹20–30k', min: 20000, max: 30000 },
  { label: '₹30–50k', min: 30000, max: 50000 },
  { label: '₹50k+', min: 50000, max: null },
];

export function activeFilterCount(r: Requirements): number {
  return [r.minRamGb, r.minStorageGb, r.minBatteryMah, r.minCameraMp].filter((x) => x != null).length + (r.require5g ? 1 : 0) + (r.processorQuery ? 1 : 0);
}
