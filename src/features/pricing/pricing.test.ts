import { describe, expect, it } from 'vitest';
import type { OnlineListing } from '@/types/domain';
import { comparePrices, isStale } from './priceComparison';
import { discountPct, estimateProfit } from './profit';

const now = new Date('2026-12-01T12:00:00Z');
const listing = (over: Partial<OnlineListing>): OnlineListing => ({
  id: 'l',
  product_id: 'p',
  platform: 'amazon',
  external_id: null,
  url: 'https://www.amazon.in/dp/X',
  source: 'manual',
  price: null,
  status: 'ok',
  status_message: null,
  checked_at: '2026-12-01T10:00:00Z',
  ...over,
});

describe('comparePrices', () => {
  it('spec example: shop ₹19,499 vs Amazon ₹20,499 / Flipkart ₹19,999', () => {
    const r = comparePrices(19499, [listing({ platform: 'amazon', price: 20499 }), listing({ platform: 'flipkart', price: 19999 })], now);
    expect(r.verdict).toBe('shop_cheaper');
    expect(r.lowestOnline).toEqual({ platform: 'flipkart', price: 19999 });
    expect(r.savings).toBe(500);
    expect(r.platforms.map((p) => p.difference)).toEqual([1000, 500]);
  });

  it('online cheaper', () => {
    expect(comparePrices(20000, [listing({ price: 19500 })], now).verdict).toBe('online_cheaper');
  });

  it('never invents a price for missing / errored / unconfigured listings', () => {
    const r = comparePrices(19499, [listing({ platform: 'amazon', status: 'not_configured', price: 1 }), listing({ platform: 'flipkart', status: 'error', price: null })], now);
    expect(r.platforms.every((p) => p.price === null)).toBe(true);
    expect(r.verdict).toBe('no_fresh_data');
    expect(r.platforms[0].statusMessage).toBe('Price source not connected');
  });

  it('missing listing shows "Not listed yet"', () => {
    const r = comparePrices(1000, [], now);
    expect(r.platforms.map((p) => p.statusMessage)).toEqual(['Not listed yet', 'Not listed yet']);
  });

  it('stale prices are shown but excluded from the verdict', () => {
    const r = comparePrices(19499, [listing({ price: 18000, checked_at: '2026-11-20T00:00:00Z' })], now);
    expect(r.platforms[0].price).toBe(18000);
    expect(r.platforms[0].isStale).toBe(true);
    expect(r.verdict).toBe('no_fresh_data');
  });
});

describe('isStale', () => {
  it('null timestamp is stale; boundary is inclusive', () => {
    expect(isStale(null, now)).toBe(true);
    expect(isStale('2026-11-29T12:00:00Z', now, 48)).toBe(false);
    expect(isStale('2026-11-29T11:59:59Z', now, 48)).toBe(true);
  });
});

describe('profit', () => {
  it('computes profit and margin', () => {
    expect(estimateProfit(19499, 17000)).toEqual({ profit: 2499, marginPct: 12.82 });
    expect(estimateProfit(19499, null)).toEqual({ profit: null, marginPct: null });
  });
  it('discount off MRP', () => {
    expect(discountPct(19499, 24999)).toBe(22);
    expect(discountPct(19499, null)).toBeNull();
    expect(discountPct(19499, 19000)).toBeNull();
  });
});
