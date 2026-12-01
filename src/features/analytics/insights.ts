import type { AdminProduct, SaleRow } from '@/types/domain';

export interface ProductSales {
  product_id: string;
  name: string;
  units: number;
  revenue: number;
  profit: number;
}

export function salesByProduct(sales: SaleRow[]): ProductSales[] {
  const m = new Map<string, ProductSales>();
  for (const s of sales) {
    const cur = m.get(s.product_id) ?? { product_id: s.product_id, name: s.product_name, units: 0, revenue: 0, profit: 0 };
    cur.units += s.quantity;
    cur.revenue += s.quantity * s.unit_price;
    cur.profit += s.profit ?? 0;
    m.set(s.product_id, cur);
  }
  return [...m.values()].sort((a, b) => b.units - a.units || b.revenue - a.revenue);
}

export interface StaffSales {
  salesperson_id: string;
  name: string;
  units: number;
  revenue: number;
  profit: number;
  sales: number;
}

export function salesByStaff(sales: SaleRow[]): StaffSales[] {
  const m = new Map<string, StaffSales>();
  for (const s of sales) {
    const cur = m.get(s.salesperson_id) ?? { salesperson_id: s.salesperson_id, name: s.salesperson_name, units: 0, revenue: 0, profit: 0, sales: 0 };
    cur.units += s.quantity;
    cur.revenue += s.quantity * s.unit_price;
    cur.profit += s.profit ?? 0;
    cur.sales += 1;
    m.set(s.salesperson_id, cur);
  }
  return [...m.values()].sort((a, b) => b.revenue - a.revenue);
}

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** One point per calendar day (local time) for the last `days` days, zero-filled. */
export function dailySeries(sales: SaleRow[], days: number, now = new Date()) {
  const out: Array<{ day: string; revenue: number; profit: number; units: number }> = [];
  const idx = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    idx.set(dayKey(d), out.length);
    out.push({ day: dayKey(d), revenue: 0, profit: 0, units: 0 });
  }
  for (const s of sales) {
    const i = idx.get(dayKey(new Date(s.sold_at)));
    if (i == null) continue;
    out[i].revenue += s.quantity * s.unit_price;
    out[i].profit += s.profit ?? 0;
    out[i].units += s.quantity;
  }
  return out;
}

/** In-stock active products with no sales in the last `days` days, biggest tied-up value first. */
export function slowMoving(products: AdminProduct[], sales: SaleRow[], days = 30, now = new Date()) {
  const since = now.getTime() - days * 86_400_000;
  const sold = new Set(sales.filter((s) => new Date(s.sold_at).getTime() >= since).map((s) => s.product_id));
  return products
    .filter((p) => p.is_active && p.stock_qty > 0 && !sold.has(p.id))
    .map((p) => ({ product: p, tiedUp: p.stock_qty * (p.purchase_cost ?? p.selling_price) }))
    .sort((a, b) => b.tiedUp - a.tiedUp);
}

export const isLowStock = (p: Pick<AdminProduct, 'stock_qty' | 'low_stock_threshold' | 'is_active'>) => p.is_active && p.stock_qty <= p.low_stock_threshold;

export function inventoryValue(products: AdminProduct[]) {
  let atCost = 0;
  let atPrice = 0;
  let atPriceWithCost = 0;
  let missingCost = 0;
  for (const p of products) {
    if (!p.is_active) continue;
    atPrice += p.stock_qty * p.selling_price;
    if (p.purchase_cost != null) {
      atCost += p.stock_qty * p.purchase_cost;
      atPriceWithCost += p.stock_qty * p.selling_price;
    } else if (p.stock_qty > 0) missingCost += 1;
  }
  // Only count profit where the cost is known, so missing costs don't inflate it.
  return { atCost, atPrice, potentialProfit: atPriceWithCost - atCost, missingCost };
}
