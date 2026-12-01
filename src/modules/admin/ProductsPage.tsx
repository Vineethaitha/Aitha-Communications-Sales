import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, NativeSelect } from '@/components/ui/input';
import { motion } from 'motion/react';
import { riseIn } from '@/components/motion';
import { Badge } from '@/components/ui/badge';
import { ProductImage } from '@/components/common/ProductImage';
import { RatingStars } from '@/components/common/RatingStars';
import { StockBadge } from '@/components/common/Badges';
import { CardListSkeleton, EmptyState, ErrorState } from '@/components/common/States';
import { useBrands } from '@/features/catalog/hooks';
import { cn, formatINR } from '@/lib/utils';
import { useAdminProducts } from './hooks';
import { PageHeader } from './AdminLayout';

export function ProductsPage() {
  const q = useAdminProducts();
  const brands = useBrands();
  const [search, setSearch] = useState('');
  const [brand, setBrand] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('active');

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (q.data ?? []).filter(
      (p) =>
        (!brand || p.brand_id === brand) &&
        (status === 'all' || (status === 'active') === p.is_active) &&
        (!s || `${p.brand_name} ${p.model} ${p.model_number ?? ''} ${p.variant ?? ''}`.toLowerCase().includes(s)),
    );
  }, [q.data, search, brand, status]);

  return (
    <div>
      <PageHeader
        kicker="Catalog"
        title={q.data ? `${q.data.length} phones` : 'Products'}
        actions={
          <Button asChild>
            <Link to="/admin/products/new">
              <Plus /> Add phone
            </Link>
          </Button>
        }
      />
      <Field label="Search model, model no., variant" icon={<Search size={18} />} value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="mb-4 mt-2 grid grid-cols-2 gap-2">
        <NativeSelect value={brand} onChange={(e) => setBrand(e.target.value)} aria-label="Brand">
          <option value="">All brands</option>
          {brands.data?.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status">
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="all">All</option>
        </NativeSelect>
      </div>

      {q.isLoading ? (
        <CardListSkeleton />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          title={q.data?.length ? 'No phones match' : 'No phones yet'}
          description={q.data?.length ? 'Try a different search or filter.' : 'Add your first phone to get started.'}
          action={
            !q.data?.length && (
              <Button asChild>
                <Link to="/admin/products/new">Add phone</Link>
              </Button>
            )
          }
        />
      ) : (
        <div>
          <ul className="space-y-2">
            {rows.map((p, i) => (
              <motion.li key={p.id} {...riseIn(i)}>
                <Link to={`/admin/products/${p.id}`} className={cn('flex items-center gap-3 p-3 transition-shadow hover:shadow-md', 'rounded-2xl bg-paper ring-1 ring-line', !p.is_active && 'opacity-60')}>
                  <ProductImage path={p.image_path} alt={p.model} className="h-14 w-12 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold tracking-tight">
                      {p.brand_name} {p.model} <span className="font-normal text-muted-foreground">· {p.ram_gb}/{p.storage_gb}GB{p.variant ? ` · ${p.variant}` : ''}</span>
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <RatingStars rating={p.recommendation_rating} />
                      <StockBadge qty={p.stock_qty} lowThreshold={p.low_stock_threshold} />
                      {!p.is_active && <Badge variant="secondary">Inactive</Badge>}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-extrabold tracking-tight">{formatINR(p.selling_price)}</p>
                    <p className={cn('text-xs font-semibold', p.margin_pct != null && p.margin_pct < 5 ? 'text-brand-red' : 'text-muted-foreground')}>
                      {p.margin_pct != null ? `${p.margin_pct}% · ${formatINR(p.est_profit)}` : 'No cost set'}
                    </p>
                  </div>
                </Link>
              </motion.li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
