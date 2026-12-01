import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Check, Plus } from 'lucide-react';
import type { Product } from '@/types/domain';
import type { RankLabel } from '@/features/recommendation/ranking';
import { discountPct } from '@/features/pricing/profit';
import { ProductImage } from '@/components/common/ProductImage';
import { RatingStars } from '@/components/common/RatingStars';
import { RankBadge, StockBadge } from '@/components/common/Badges';
import { PriceComparisonPanel } from '@/components/common/PriceComparisonPanel';
import { cn, formatINR } from '@/lib/utils';
import { useCompare } from './compareStore';

export function ProductCard({ product: p, label, rank, dimmed }: { product: Product; label?: RankLabel; rank?: number; dimmed?: boolean }) {
  const compare = useCompare();
  const selected = compare.has(p.id);
  const off = discountPct(p.selling_price, p.mrp);
  const top = label === 'top_pick';

  return (
    <article
      className={cn(
        'relative flex gap-3 rounded-[1.6rem] bg-paper p-3 ring-1 ring-line transition-shadow',
        top && 'ring-2 ring-brand-red shadow-[0_18px_40px_-22px_rgb(237_0_23/0.6)]',
        dimmed && 'opacity-55',
      )}
    >
      <Link to={`/sales/product/${p.id}`} className="absolute inset-0 z-0 rounded-[1.6rem]" aria-label={`${p.brand_name} ${p.model} details`} />
      <ProductImage path={p.image_path} alt={`${p.brand_name} ${p.model}`} className="h-28 w-20 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-1.5">
          {rank != null && <span className="text-xs font-extrabold text-muted-foreground">#{rank}</span>}
          {label && <RankBadge label={label} />}
        </div>
        <h3 className="truncate text-[16px] font-bold leading-tight tracking-tight">
          {p.brand_name} {p.model}
        </h3>
        <p className="text-[13px] text-muted-foreground">
          {p.ram_gb}GB · {p.storage_gb}GB{p.variant ? ` · ${p.variant}` : ''}
          {p.has_5g && <span className="ml-1.5 rounded-md bg-brand-blue/10 px-1.5 py-0.5 text-[11px] font-bold text-brand-blue">5G</span>}
        </p>
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-[22px] font-extrabold tracking-tight">{formatINR(p.selling_price)}</span>
          {p.mrp && p.mrp > p.selling_price && <span className="text-xs text-muted-foreground line-through">{formatINR(p.mrp)}</span>}
          {off != null && <span className="whitespace-nowrap text-xs font-bold text-emerald-700">{off}% off</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RatingStars rating={p.recommendation_rating} />
          <StockBadge qty={p.stock_qty} lowThreshold={p.low_stock_threshold} />
        </div>
        <PriceComparisonPanel shopPrice={p.selling_price} listings={p.online_listings} compact />
      </div>
      <motion.button
        type="button"
        whileTap={{ scale: 0.85 }}
        onClick={() => compare.toggle(p.id)}
        disabled={!selected && compare.isFull}
        className={cn(
          'relative z-10 grid h-10 w-10 shrink-0 place-items-center self-start rounded-full transition-colors disabled:opacity-30',
          selected ? 'bg-ink text-white' : 'bg-paper text-ink ring-1 ring-line',
        )}
        aria-pressed={selected}
        aria-label={selected ? 'Remove from compare' : 'Add to compare'}
      >
        {selected ? <Check size={18} /> : <Plus size={18} />}
      </motion.button>
    </article>
  );
}
