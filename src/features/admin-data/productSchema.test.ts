import { describe, expect, it } from 'vitest';
import { productSchema } from './productSchema';

const base = {
  brand_id: '0b9f7c8e-6f39-4b8e-9d8c-2f1d7b3a9c11',
  model: 'Galaxy M35',
  ram_gb: '8',
  storage_gb: '128',
  has_5g: true,
  selling_price: '19499',
  mrp: '24999',
  purchase_cost: '',
  min_selling_price: '18800',
  battery_mah: '',
  main_camera_mp: '',
  recommendation_rating: 5,
  low_stock_threshold: '2',
  opening_stock: '',
  is_active: true,
};

describe('productSchema', () => {
  it('coerces numeric strings and empties', () => {
    const r = productSchema.parse(base);
    expect(r.ram_gb).toBe(8);
    expect(r.purchase_cost).toBeNull();
    expect(r.battery_mah).toBeNull();
  });
  it('rejects selling price above MRP', () => {
    const r = productSchema.safeParse({ ...base, selling_price: '30000' });
    expect(r.success).toBe(false);
  });
  it('rejects minimum price above selling price', () => {
    const r = productSchema.safeParse({ ...base, min_selling_price: '20000' });
    expect(r.success).toBe(false);
  });
  it('requires model and positive RAM', () => {
    expect(productSchema.safeParse({ ...base, model: ' ' }).success).toBe(false);
    expect(productSchema.safeParse({ ...base, ram_gb: '0' }).success).toBe(false);
  });
});
