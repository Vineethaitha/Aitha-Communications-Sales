import type { OnlineListing, OnlinePlatform } from '@/types/domain';

/**
 * Shop vs online price comparison.
 *
 * Rules (from the product requirements):
 *   * Never fabricate prices: only listings with status 'ok' AND a price count.
 *   * Prices older than `staleAfterHours` are shown but flagged and excluded
 *     from the "better price" verdict.
 */
export const DEFAULT_STALE_AFTER_HOURS = 48;
export const PLATFORMS: OnlinePlatform[] = ['amazon', 'flipkart'];
export const PLATFORM_LABEL: Record<OnlinePlatform, string> = { amazon: 'Amazon', flipkart: 'Flipkart' };

export interface PlatformPrice {
  platform: OnlinePlatform;
  price: number | null;
  /** online − shop. Positive ⇒ the shop is cheaper by this much. */
  difference: number | null;
  checkedAt: string | null;
  url: string | null;
  isStale: boolean;
  hasPrice: boolean;
  statusMessage: string | null;
}

export type Verdict = 'shop_cheaper' | 'same_price' | 'online_cheaper' | 'no_fresh_data';

export interface PriceComparison {
  shopPrice: number;
  platforms: PlatformPrice[];
  verdict: Verdict;
  /** Lowest fresh online price, if any. */
  lowestOnline: { platform: OnlinePlatform; price: number } | null;
  /** lowestOnline − shopPrice (positive ⇒ shop saves the customer money). */
  savings: number | null;
}

export function isStale(checkedAt: string | null, now: Date, staleAfterHours = DEFAULT_STALE_AFTER_HOURS): boolean {
  if (!checkedAt) return true;
  const ageMs = now.getTime() - new Date(checkedAt).getTime();
  return !(ageMs <= staleAfterHours * 3_600_000);
}

function statusText(l: OnlineListing | undefined): string | null {
  if (!l) return 'Not listed yet';
  if (l.status === 'ok' && l.price != null) return null;
  if (l.status_message) return l.status_message;
  switch (l.status) {
    case 'not_configured':
      return 'Price source not connected';
    case 'error':
      return 'Could not fetch price';
    default:
      return 'Price unavailable';
  }
}

export function comparePrices(
  shopPrice: number,
  listings: OnlineListing[],
  now: Date = new Date(),
  staleAfterHours = DEFAULT_STALE_AFTER_HOURS,
): PriceComparison {
  const platforms: PlatformPrice[] = PLATFORMS.map((platform) => {
    const l = listings.find((x) => x.platform === platform);
    const hasPrice = !!l && l.status === 'ok' && l.price != null && l.price > 0;
    const price = hasPrice ? Number(l!.price) : null;
    return {
      platform,
      price,
      difference: price != null ? price - shopPrice : null,
      checkedAt: l?.checked_at ?? null,
      url: l?.url ?? null,
      isStale: hasPrice ? isStale(l!.checked_at, now, staleAfterHours) : false,
      hasPrice,
      statusMessage: statusText(l),
    };
  });

  const fresh = platforms.filter((p) => p.hasPrice && !p.isStale) as Array<PlatformPrice & { price: number }>;
  if (fresh.length === 0) {
    return { shopPrice, platforms, verdict: 'no_fresh_data', lowestOnline: null, savings: null };
  }
  const lowest = fresh.reduce((a, b) => (b.price < a.price ? b : a));
  const savings = lowest.price - shopPrice;
  return {
    shopPrice,
    platforms,
    verdict: savings > 0 ? 'shop_cheaper' : savings === 0 ? 'same_price' : 'online_cheaper',
    lowestOnline: { platform: lowest.platform, price: lowest.price },
    savings,
  };
}
