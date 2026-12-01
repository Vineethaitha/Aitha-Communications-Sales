import { useQuery } from '@tanstack/react-query';
import { fetchPriceLog } from '@/features/admin-data/adminService';
import { qk } from '@/lib/queryClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDateTime, formatINR } from '@/lib/utils';

const FIELD: Record<string, string> = { selling_price: 'Selling price', mrp: 'MRP', purchase_cost: 'Purchase cost', min_selling_price: 'Minimum price' };

export function PriceHistory({ productId }: { productId: string }) {
  const q = useQuery({ queryKey: qk.priceLog(productId), queryFn: () => fetchPriceLog(productId) });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Price change log</CardTitle>
      </CardHeader>
      <CardContent>
        {q.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : !q.data?.length ? (
          <p className="text-sm text-muted-foreground">No price changes yet.</p>
        ) : (
          <ul className="max-h-64 divide-y divide-line overflow-y-auto text-sm">
            {q.data.map((l) => (
              <li key={l.id} className="flex justify-between gap-2 py-2">
                <span>
                  <span className="font-bold">{FIELD[l.field] ?? l.field}</span>{' '}
                  <span className="text-muted-foreground">
                    {formatINR(l.old_value)} → {formatINR(l.new_value)}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{formatDateTime(l.changed_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
