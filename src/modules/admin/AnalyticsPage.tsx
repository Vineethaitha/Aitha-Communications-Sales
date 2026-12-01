import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/common/States';
import { RatingStars } from '@/components/common/RatingStars';
import { dailySeries, salesByProduct, salesByStaff, slowMoving } from '@/features/analytics/insights';
import { formatINR } from '@/lib/utils';
import { useAdminProducts, useSales } from './hooks';
import { PageHeader } from './AdminLayout';

const compactINR = (n: number) => (n >= 100000 ? `₹${(n / 100000).toFixed(1)}L` : n >= 1000 ? `₹${Math.round(n / 1000)}k` : `₹${n}`);

export function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const sales = useSales(days);
  const products = useAdminProducts();

  if (sales.isError) return <ErrorState error={sales.error} onRetry={() => sales.refetch()} />;
  const s = sales.data ?? [];
  const series = dailySeries(s, days).map((d) => ({ ...d, label: d.day.slice(5) }));
  const byProduct = salesByProduct(s).slice(0, 10);
  const byStaff = salesByStaff(s);
  const slow = slowMoving(products.data ?? [], s, Math.min(days, 30)).slice(0, 10);

  return (
    <div className="space-y-4">
      <PageHeader
        kicker="Insights"
        title="Analytics"
      />
      <Segmented
        layoutId="analytics-period"
        value={String(days) as '7' | '30' | '90'}
        onChange={(v) => setDays(Number(v))}
        options={[
          { value: '7', label: '7 days' },
          { value: '30', label: '30 days' },
          { value: '90', label: '90 days' },
        ]}
      />
      {sales.isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : s.length === 0 ? (
        <EmptyState title="No sales in this period" description="Sales recorded by salespeople will appear here." />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Revenue & profit</CardTitle>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8e9ee" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                  <YAxis tickFormatter={compactINR} tick={{ fontSize: 11 }} width={48} />
                  <Tooltip formatter={(v: number) => formatINR(v)} contentStyle={{ borderRadius: 16, border: '1px solid #e8e9ee', fontFamily: 'Outfit' }} />
                  <Line type="monotone" dataKey="revenue" name="Revenue" stroke="#0075ea" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="profit" name="Profit" stroke="#ed0017" strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Most sold phones</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byProduct} layout="vertical" margin={{ left: 8, right: 8 }}>
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="units" name="Units" fill="#0075ea" radius={[0, 8, 8, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Salesperson performance</CardTitle>
              </CardHeader>
              <CardContent>
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="py-1">Name</th>
                      <th className="py-1 text-right">Phones</th>
                      <th className="py-1 text-right">Revenue</th>
                      <th className="py-1 text-right">Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {byStaff.map((r) => (
                      <tr key={r.salesperson_id}>
                        <td className="py-2 font-bold">{r.name || '—'}</td>
                        <td className="py-2 text-right">{r.units}</td>
                        <td className="py-2 text-right">{formatINR(r.revenue)}</td>
                        <td className="py-2 text-right">{formatINR(r.profit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>
        </>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Slow-moving inventory</CardTitle>
          <CardDescription>In stock but not sold in the last {Math.min(days, 30)} days — consider raising the rating or a scheme.</CardDescription>
        </CardHeader>
        <CardContent>
          {slow.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing slow-moving.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {slow.map(({ product: p, tiedUp }) => (
                <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                  <span className="min-w-0 truncate">
                    {p.brand_name} {p.model} {p.ram_gb}/{p.storage_gb} · {p.stock_qty} in stock
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    <RatingStars rating={p.recommendation_rating} />
                    <span className="font-extrabold">{formatINR(tiedUp)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
