import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthProvider';
import { fetchMySales } from '@/features/catalog/catalogService';
import { useCatalog } from '@/features/catalog/hooks';
import { qk } from '@/lib/queryClient';
import { CardListSkeleton, EmptyState, ErrorState } from '@/components/common/States';
import { formatDateTime, formatINR } from '@/lib/utils';
import { motion } from 'motion/react';
import { PageHeader } from '@/components/AppShell';
import { Orbs } from '@/components/brand';
import { riseIn } from '@/components/motion';

export function MySalesPage() {
  const { profile } = useAuth();
  const catalog = useCatalog();
  const q = useQuery({ queryKey: qk.mySales, queryFn: () => fetchMySales(profile!.id), enabled: !!profile });

  if (q.isLoading) return <CardListSkeleton count={3} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data?.length) return <EmptyState title="No sales recorded yet" description="Use “Record sale” on a phone after the customer pays." />;

  const name = (id: string) => {
    const p = catalog.data?.find((x) => x.id === id);
    return p ? `${p.brand_name} ${p.model} (${p.ram_gb}/${p.storage_gb})` : 'Phone';
  };
  const today = new Date().toDateString();
  const todays = q.data.filter((s) => new Date(s.sold_at).toDateString() === today);

  return (
    <div className="space-y-4">
      <PageHeader kicker="Your counter" title="My sales" />
      <div className="relative overflow-hidden rounded-[2rem] bg-ink p-6 text-white">
        <Orbs className="opacity-60" />
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/50">Today</p>
        <div className="mt-3 grid grid-cols-2 gap-4">
          <div>
            <p className="text-[2.4rem] font-extrabold leading-none tracking-tight">{todays.reduce((a, s) => a + s.quantity, 0)}</p>
            <p className="mt-1 text-sm text-white/60">phones sold</p>
          </div>
          <div>
            <p className="text-[1.6rem] font-extrabold leading-tight tracking-tight">{formatINR(todays.reduce((a, s) => a + s.quantity * s.unit_price, 0))}</p>
            <p className="mt-1 text-sm text-white/60">value</p>
          </div>
        </div>
      </div>
      <ul className="space-y-2">
        {q.data.map((s, i) => (
          <motion.li key={s.id} {...riseIn(i)} className="flex items-center justify-between gap-3 rounded-2xl bg-paper p-4 ring-1 ring-line">
            <div className="min-w-0">
              <p className="truncate font-bold">{name(s.product_id)}</p>
              <p className="text-xs text-muted-foreground">{formatDateTime(s.sold_at)}</p>
            </div>
            <p className="shrink-0 text-right font-extrabold tracking-tight">
              {s.quantity > 1 && <span className="text-xs text-muted-foreground">{s.quantity} × </span>}
              {formatINR(s.unit_price)}
            </p>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
