/** Admin-only helpers. Never import into salesperson modules. */
export function estimateProfit(sellingPrice: number | null | undefined, purchaseCost: number | null | undefined) {
  if (sellingPrice == null || purchaseCost == null || !(sellingPrice > 0)) return { profit: null, marginPct: null };
  const profit = sellingPrice - purchaseCost;
  return { profit, marginPct: Math.round((profit / sellingPrice) * 10000) / 100 };
}

/** Public: discount off MRP, rounded to a whole percent. */
export function discountPct(sellingPrice: number, mrp: number | null | undefined): number | null {
  if (!mrp || mrp <= sellingPrice) return null;
  return Math.round(((mrp - sellingPrice) / mrp) * 100);
}
