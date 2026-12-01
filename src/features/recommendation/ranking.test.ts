import { describe, expect, it } from 'vitest';
import { makeProduct } from '@/test/fixtures';
import { matchesQuery, rankProducts } from './ranking';

describe('rankProducts', () => {
  it('spec example: owner rating beats a cheaper price', () => {
    const a = makeProduct({ model: 'A', selling_price: 18999, recommendation_rating: 3 });
    const b = makeProduct({ model: 'B', selling_price: 19499, recommendation_rating: 5 });
    const c = makeProduct({ model: 'C', selling_price: 17999, recommendation_rating: 2 });
    const { available } = rankProducts([a, b, c], { maxBudget: 20000 });
    expect(available.map((r) => r.product.model)).toEqual(['B', 'A', 'C']);
    expect(available[0].label).toBe('top_pick');
  });

  it('applies the budget range inclusively', () => {
    const items = [14999, 15000, 20000, 20001].map((selling_price) => makeProduct({ selling_price }));
    const { available } = rankProducts(items, { minBudget: 15000, maxBudget: 20000 });
    expect(available.map((r) => r.product.selling_price).sort()).toEqual([15000, 20000]);
  });

  it('never ranks out-of-stock devices as purchase options', () => {
    const star = makeProduct({ model: 'Star', recommendation_rating: 5, stock_qty: 0 });
    const ok = makeProduct({ model: 'Ok', recommendation_rating: 2 });
    const res = rankProducts([star, ok]);
    expect(res.available.map((r) => r.product.model)).toEqual(['Ok']);
    expect(res.outOfStock.map((p) => p.model)).toEqual(['Star']);
  });

  it('excludes inactive products entirely', () => {
    const res = rankProducts([makeProduct({ is_active: false })]);
    expect(res.available).toHaveLength(0);
    expect(res.outOfStock).toHaveLength(0);
  });

  it('breaks rating ties on spec value, then price', () => {
    const weak = makeProduct({ model: 'Weak', ram_gb: 4, selling_price: 15000 });
    const strong = makeProduct({ model: 'Strong', ram_gb: 12, selling_price: 18000 });
    const strongCheaper = makeProduct({ model: 'StrongCheaper', ram_gb: 12, selling_price: 17000 });
    const { available } = rankProducts([weak, strong, strongCheaper]);
    expect(available.map((r) => r.product.model)).toEqual(['StrongCheaper', 'Strong', 'Weak']);
  });

  it('labels: top pick, owner recommended, one best match, alternatives', () => {
    const items = [
      makeProduct({ model: 'R5', recommendation_rating: 5 }),
      makeProduct({ model: 'R4', recommendation_rating: 4 }),
      makeProduct({ model: 'R3big', recommendation_rating: 3, ram_gb: 12 }),
      makeProduct({ model: 'R3', recommendation_rating: 3 }),
    ];
    const labels = Object.fromEntries(rankProducts(items).available.map((r) => [r.product.model, r.label]));
    expect(labels).toEqual({ R5: 'top_pick', R4: 'owner_recommended', R3big: 'best_match', R3: 'alternative' });
  });

  it('when nothing is owner-recommended the first result is the best match, not a top pick', () => {
    const { available } = rankProducts([makeProduct({ recommendation_rating: 3, ram_gb: 12 }), makeProduct({ recommendation_rating: 2 })]);
    expect(available[0].label).toBe('best_match');
    expect(available.some((r) => r.label === 'top_pick')).toBe(false);
  });

  it('applies spec filters', () => {
    const items = [
      makeProduct({ model: 'no5g', has_5g: false }),
      makeProduct({ model: 'smallram', ram_gb: 4 }),
      makeProduct({ model: 'weakbatt', battery_mah: 4000 }),
      makeProduct({ model: 'lowcam', main_camera_mp: 12 }),
      makeProduct({ model: 'snap', processor: 'Snapdragon 6 Gen 1' }),
      makeProduct({ model: 'other', brand_id: 'xiaomi' }),
    ];
    const r = rankProducts(items, {
      require5g: true,
      minRamGb: 6,
      minBatteryMah: 5000,
      minCameraMp: 48,
      processorQuery: 'snapdragon',
      brandIds: ['samsung'],
    });
    expect(r.available.map((x) => x.product.model)).toEqual(['snap']);
  });
});

describe('matchesQuery', () => {
  const p = makeProduct({ brand_name: 'Samsung', model: 'Galaxy M35', model_number: 'SM-M356B', ram_gb: 8, storage_gb: 128 });
  it.each([
    ['galaxy', true],
    ['samsung m35', true],
    ['SM-M356B', true],
    ['m35 8gb', true],
    ['8/128', true],
    ['  ', true],
    ['redmi', false],
    ['m35 12gb', false],
  ])('%s → %s', (q, expected) => expect(matchesQuery(p, q)).toBe(expected));
});
