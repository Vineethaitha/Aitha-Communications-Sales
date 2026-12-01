import type { Product } from '@/types/domain';

/**
 * Recommendation engine — the heart of the salesperson experience.
 *
 * Pipeline:
 *   1. HARD filters: customer budget, brand, specs, text query. A product that
 *      fails any of these is never shown.
 *   2. Split by availability: out-of-stock devices are NEVER ranked as a
 *      purchase option; they are returned separately for reference.
 *   3. Rank available devices by, in priority order:
 *        a. owner recommendation rating (desc)  ← the owner's business intent
 *        b. spec value score within the result set (desc)
 *        c. selling price (asc)
 *        d. stock quantity (desc)
 *      i.e. a 5★ phone at ₹19,499 beats a 3★ phone at ₹18,999 — we do NOT
 *      just recommend the cheapest device.
 *   4. Assign customer-facing labels (no confidential reasons).
 */

export interface Requirements {
  query?: string;
  minBudget?: number | null;
  maxBudget?: number | null;
  brandIds?: string[];
  minRamGb?: number | null;
  minStorageGb?: number | null;
  processorQuery?: string;
  minBatteryMah?: number | null;
  minCameraMp?: number | null;
  require5g?: boolean;
}

export type RankLabel = 'top_pick' | 'owner_recommended' | 'best_match' | 'alternative';

export const RANK_LABEL_TEXT: Record<RankLabel, string> = {
  top_pick: 'Top Pick',
  owner_recommended: 'Owner Recommended',
  best_match: 'Best Match',
  alternative: 'Alternative Option',
};

export interface RankedProduct {
  product: Product;
  rank: number; // 1-based
  label: RankLabel;
  specScore: number; // 0..1 relative to the other matches
}

export interface RankingResult {
  available: RankedProduct[];
  outOfStock: Product[];
}

/** Rating at or above this counts as "owner recommended". */
export const OWNER_RECOMMENDED_MIN_RATING = 4;

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

export function searchHaystack(p: Product): string {
  return norm(
    [p.brand_name, p.model, p.model_number, p.variant, `${p.ram_gb}gb`, `${p.storage_gb}gb`, `${p.ram_gb}/${p.storage_gb}`]
      .filter(Boolean)
      .join(' '),
  );
}

/** Every whitespace-separated token must appear somewhere (brand, model, model number, variant, memory). */
export function matchesQuery(p: Product, query: string | undefined): boolean {
  if (!query || !query.trim()) return true;
  const hay = searchHaystack(p);
  return norm(query)
    .split(' ')
    .every((tok) => hay.includes(tok));
}

const isSet = (n: number | null | undefined): n is number => typeof n === 'number' && Number.isFinite(n);

export function matchesRequirements(p: Product, r: Requirements): boolean {
  if (isSet(r.minBudget) && p.selling_price < r.minBudget) return false;
  if (isSet(r.maxBudget) && p.selling_price > r.maxBudget) return false;
  if (r.brandIds && r.brandIds.length > 0 && !r.brandIds.includes(p.brand_id)) return false;
  if (isSet(r.minRamGb) && p.ram_gb < r.minRamGb) return false;
  if (isSet(r.minStorageGb) && p.storage_gb < r.minStorageGb) return false;
  if (isSet(r.minBatteryMah) && (p.battery_mah ?? 0) < r.minBatteryMah) return false;
  if (isSet(r.minCameraMp) && (p.main_camera_mp ?? 0) < r.minCameraMp) return false;
  if (r.require5g && !p.has_5g) return false;
  if (r.processorQuery?.trim() && !norm(p.processor ?? '').includes(norm(r.processorQuery))) return false;
  return matchesQuery(p, r.query);
}

export const isAvailable = (p: Product) => p.is_active && p.stock_qty > 0;

/**
 * Hardware value relative to the other candidates (0..1). Each dimension is
 * normalised by the best value in the set so the score is comparable within
 * one search, not across searches.
 */
export function specScores(products: Product[]): Map<string, number> {
  const dims: Array<(p: Product) => number> = [
    (p) => p.ram_gb,
    (p) => p.storage_gb,
    (p) => p.battery_mah ?? 0,
    (p) => p.main_camera_mp ?? 0,
    (p) => (p.has_5g ? 1 : 0),
  ];
  const maxes = dims.map((d) => Math.max(0, ...products.map(d)));
  const scores = new Map<string, number>();
  for (const p of products) {
    const parts = dims.map((d, i) => (maxes[i] > 0 ? d(p) / maxes[i] : 0));
    scores.set(p.id, parts.reduce((a, b) => a + b, 0) / dims.length);
  }
  return scores;
}

export function compareForRanking(a: Product, b: Product, scores: Map<string, number>): number {
  return (
    b.recommendation_rating - a.recommendation_rating ||
    (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0) ||
    a.selling_price - b.selling_price ||
    b.stock_qty - a.stock_qty ||
    a.model.localeCompare(b.model)
  );
}

export function rankProducts(products: Product[], requirements: Requirements = {}): RankingResult {
  const matches = products.filter((p) => p.is_active && matchesRequirements(p, requirements));
  const available = matches.filter(isAvailable);
  const outOfStock = matches.filter((p) => !isAvailable(p)).sort((a, b) => a.selling_price - b.selling_price);

  const scores = specScores(available);
  const sorted = [...available].sort((a, b) => compareForRanking(a, b, scores));

  const labels = new Map<string, RankLabel>();
  sorted.forEach((p, i) => {
    if (p.recommendation_rating >= OWNER_RECOMMENDED_MIN_RATING) {
      labels.set(p.id, i === 0 ? 'top_pick' : 'owner_recommended');
    }
  });
  // "Best Match": the strongest hardware among devices the owner hasn't flagged.
  const unlabeled = sorted.filter((p) => !labels.has(p.id));
  if (unlabeled.length > 0) {
    const best = unlabeled.reduce((a, b) => ((scores.get(b.id) ?? 0) > (scores.get(a.id) ?? 0) ? b : a));
    labels.set(best.id, 'best_match');
  }

  return {
    available: sorted.map((product, i) => ({
      product,
      rank: i + 1,
      label: labels.get(product.id) ?? 'alternative',
      specScore: scores.get(product.id) ?? 0,
    })),
    outOfStock,
  };
}
