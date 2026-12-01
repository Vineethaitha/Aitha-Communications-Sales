import { ExternalLink, Info } from 'lucide-react';
import type { OnlineListing } from '@/types/domain';
import { comparePrices, PLATFORM_LABEL } from '@/features/pricing/priceComparison';
import { cn, formatDateTime, formatINR, timeAgo } from '@/lib/utils';

/** Our shop price vs Amazon/Flipkart. Shows only verified prices; never invents one. */
export function PriceComparisonPanel({ shopPrice, listings, compact = false }: { shopPrice: number; listings: OnlineListing[]; compact?: boolean }) {
  const c = comparePrices(shopPrice, listings);

  const verdict =
    c.verdict === 'shop_cheaper' ? (
      <p className="rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm font-bold text-emerald-700">
        Our price is {formatINR(c.savings)} lower than {PLATFORM_LABEL[c.lowestOnline!.platform]}
      </p>
    ) : c.verdict === 'same_price' ? (
      <p className="rounded-2xl bg-wash px-4 py-3 text-sm font-bold ring-1 ring-line">Same price as {PLATFORM_LABEL[c.lowestOnline!.platform]}</p>
    ) : c.verdict === 'online_cheaper' ? (
      <p className="rounded-2xl bg-brand-red/10 px-4 py-3 text-sm font-bold text-brand-red">
        {PLATFORM_LABEL[c.lowestOnline!.platform]} is {formatINR(-c.savings!)} cheaper online
      </p>
    ) : (
      <p className="flex items-center gap-1.5 rounded-2xl bg-wash px-4 py-3 text-xs font-medium text-muted-foreground ring-1 ring-line">
        <Info className="h-3.5 w-3.5" /> No recently verified online price
      </p>
    );

  if (compact) {
    return (
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
        {c.platforms.map((p) => (
          <span key={p.platform} className={cn('text-muted-foreground', p.isStale && 'opacity-60')}>
            {PLATFORM_LABEL[p.platform]}: <span className="font-semibold text-foreground">{p.price != null ? formatINR(p.price) : '—'}</span>
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <table className="w-full text-sm">
        <thead className="sr-only">
          <tr>
            <th>Platform</th>
            <th>Price</th>
            <th>Difference</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          <tr>
            <td className="py-2.5 font-bold">Our Shop</td>
            <td className="py-2.5 text-right text-lg font-extrabold tracking-tight">{formatINR(shopPrice)}</td>
            <td />
          </tr>
          {c.platforms.map((p) => (
            <tr key={p.platform} className={cn(p.isStale && 'opacity-70')}>
              <td className="py-2">
                <div className="font-medium">
                  {p.url ? (
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand-blue underline-offset-2 hover:underline">
                      {PLATFORM_LABEL[p.platform]} <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    PLATFORM_LABEL[p.platform]
                  )}
                </div>
                <div className="text-xs text-muted-foreground" title={formatDateTime(p.checkedAt)}>
                  {p.hasPrice ? `Checked ${timeAgo(p.checkedAt)}${p.isStale ? ' · outdated' : ''}` : p.statusMessage}
                </div>
              </td>
              <td className="py-2 text-right font-semibold">{p.price != null ? formatINR(p.price) : '—'}</td>
              <td className="py-2 pl-2 text-right text-xs">
                {p.difference != null && (
                  <span className={cn('font-semibold', p.difference > 0 ? 'text-emerald-700' : p.difference < 0 ? 'text-brand-red' : 'text-muted-foreground')}>
                    {p.difference > 0 ? '+' : p.difference < 0 ? '−' : ''}
                    {formatINR(Math.abs(p.difference))}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {verdict}
    </div>
  );
}
