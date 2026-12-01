import { describe, expect, it } from 'vitest';
import type { AdminProduct, SaleRow } from '@/types/domain';
import { dailySeries, inventoryValue, isLowStock, salesByProduct, salesByStaff, slowMoving } from './insights';

const sale = (o: Partial<SaleRow>): SaleRow => ({
  id: Math.random().toString(),
  product_id: 'a',
  salesperson_id: 'u1',
  quantity: 1,
  unit_price: 10000,
  unit_cost: 9000,
  profit: 1000,
  sold_at: '2026-11-30T10:00:00',
  salesperson_name: 'Ravi',
  product_name: 'Phone A',
  ...o,
});
const prod = (o: Partial<AdminProduct>) => ({ id: 'a', is_active: true, stock_qty: 3, low_stock_threshold: 2, selling_price: 10000, purchase_cost: 9000, ...o }) as AdminProduct;

describe('insights', () => {
  const sales = [sale({}), sale({ quantity: 2, profit: 2000 }), sale({ product_id: 'b', product_name: 'Phone B', salesperson_id: 'u2', salesperson_name: 'Asha' })];

  it('aggregates by product, most units first', () => {
    expect(salesByProduct(sales)).toEqual([
      { product_id: 'a', name: 'Phone A', units: 3, revenue: 30000, profit: 3000 },
      { product_id: 'b', name: 'Phone B', units: 1, revenue: 10000, profit: 1000 },
    ]);
  });

  it('aggregates by salesperson', () => {
    const r = salesByStaff(sales);
    expect(r[0]).toMatchObject({ name: 'Ravi', units: 3, sales: 2, revenue: 30000 });
  });

  it('zero-fills daily series', () => {
    const s = dailySeries(sales, 3, new Date('2026-12-01T12:00:00'));
    expect(s.map((d) => d.day)).toEqual(['2026-11-29', '2026-11-30', '2026-12-01']);
    expect(s[1].units).toBe(4);
    expect(s[0].units).toBe(0);
  });

  it('finds slow-moving stock', () => {
    const now = new Date('2026-12-01T12:00:00');
    const r = slowMoving([prod({ id: 'a' }), prod({ id: 'c' }), prod({ id: 'd', stock_qty: 0 })], sales, 30, now);
    expect(r.map((x) => x.product.id)).toEqual(['c']);
  });

  it('low stock and inventory value', () => {
    expect(isLowStock(prod({ stock_qty: 2 }))).toBe(true);
    expect(isLowStock(prod({ stock_qty: 3 }))).toBe(false);
    expect(inventoryValue([prod({}), prod({ purchase_cost: null })])).toEqual({ atCost: 27000, atPrice: 60000, potentialProfit: 3000, missingCost: 1 });
  });
});
