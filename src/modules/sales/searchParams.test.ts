import { describe, expect, it } from 'vitest';
import { paramsToRequirements, requirementsToParams } from './searchParams';

describe('search params round-trip', () => {
  it('preserves all requirements', () => {
    const r = {
      query: 'galaxy',
      minBudget: 15000,
      maxBudget: 20000,
      brandIds: ['a', 'b'],
      minRamGb: 8,
      minStorageGb: 128,
      processorQuery: 'snapdragon',
      minBatteryMah: 5000,
      minCameraMp: 50,
      require5g: true,
      showOutOfStock: true,
    };
    expect(paramsToRequirements(requirementsToParams(r))).toEqual(r);
  });
  it('empty params → no constraints', () => {
    const r = paramsToRequirements(new URLSearchParams());
    expect(r.minBudget).toBeNull();
    expect(r.brandIds).toEqual([]);
    expect(r.require5g).toBe(false);
  });
});
