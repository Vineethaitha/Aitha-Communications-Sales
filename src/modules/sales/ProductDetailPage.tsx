import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, Check, GitCompareArrows, Share2 } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import { useCatalog } from '@/features/catalog/hooks';
import { recordSale } from '@/features/catalog/catalogService';
import { isAvailable, OWNER_RECOMMENDED_MIN_RATING } from '@/features/recommendation/ranking';
import { discountPct } from '@/features/pricing/profit';
import { qk } from '@/lib/queryClient';
import { Button, IconButton } from '@/components/ui/button';
import { Kicker } from '@/components/ui/segmented';
import { Orbs } from '@/components/brand';
import { SplitWords } from '@/components/motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/input';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { ProductImage } from '@/components/common/ProductImage';
import { RatingStars } from '@/components/common/RatingStars';
import { StockBadge } from '@/components/common/Badges';
import { PriceComparisonPanel } from '@/components/common/PriceComparisonPanel';
import { EmptyState, ErrorState } from '@/components/common/States';
import { Skeleton } from '@/components/ui/skeleton';
import { formatINR, timeAgo, toNum } from '@/lib/utils';
import type { Product } from '@/types/domain';
import { useCompare } from './compareStore';

export function specRows(p: Product): Array<[string, string]> {
  return [
    ['RAM', `${p.ram_gb} GB`],
    ['Storage', `${p.storage_gb} GB`],
    ['Processor', p.processor ?? '—'],
    ['Display', p.display ?? '—'],
    ['Battery', p.battery_mah ? `${p.battery_mah} mAh` : '—'],
    ['Main camera', p.main_camera_mp ? `${p.main_camera_mp} MP` : '—'],
    ['Camera details', p.camera_details ?? '—'],
    ['5G', p.has_5g ? 'Yes' : 'No'],
    ['Model no.', p.model_number ?? '—'],
  ];
}

export function shareText(p: Product) {
  return [
    `*${p.brand_name} ${p.model}* (${p.ram_gb}GB/${p.storage_gb}GB${p.variant ? `, ${p.variant}` : ''})`,
    `Price: ${formatINR(p.selling_price)}${p.mrp && p.mrp > p.selling_price ? ` (MRP ${formatINR(p.mrp)})` : ''}`,
    p.processor && `Processor: ${p.processor}`,
    p.battery_mah && `Battery: ${p.battery_mah} mAh`,
    p.main_camera_mp && `Camera: ${p.main_camera_mp} MP`,
    p.has_5g && '5G ready',
  ]
    .filter(Boolean)
    .join('\n');
}

export function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const catalog = useCatalog();
  const compare = useCompare();
  const [saleOpen, setSaleOpen] = useState(false);

  if (catalog.isLoading)
    return (
      <div className="space-y-3">
        <Skeleton className="h-64 w-full rounded-[2rem]" />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-40 w-full rounded-[1.75rem]" />
      </div>
    );
  if (catalog.isError) return <ErrorState error={catalog.error} onRetry={() => catalog.refetch()} />;
  const p = catalog.data?.find((x) => x.id === id);
  if (!p) return <EmptyState title="Phone not found" description="It may have been removed from the catalog." action={<Button onClick={() => navigate('/sales')}>Back to search</Button>} />;

  const off = discountPct(p.selling_price, p.mrp);
  const available = isAvailable(p);

  return (
    <div className="space-y-4">
      <IconButton label="Back" onClick={() => navigate(-1)}>
        <ArrowLeft size={18} />
      </IconButton>

      <div className="relative -mx-5 px-5">
        <Orbs />
        <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 22 }}>
          <ProductImage path={p.image_path} alt={`${p.brand_name} ${p.model}`} className="h-64 w-full rounded-[2rem] bg-paper ring-1 ring-line" />
        </motion.div>
        <div className="mt-5 space-y-2">
          <Kicker>{p.brand_name}</Kicker>
          <h1 className="text-[2.3rem] font-extrabold leading-[0.95] tracking-[-0.03em]">
            <SplitWords text={p.model} />
          </h1>
          <p className="text-muted-foreground">
            {p.ram_gb}GB RAM · {p.storage_gb}GB{p.variant ? ` · ${p.variant}` : ''}
          </p>
          <div className="flex items-baseline gap-2">
            <span className="text-[2.2rem] font-extrabold tracking-tight">{formatINR(p.selling_price)}</span>
            {p.mrp && p.mrp > p.selling_price && <span className="text-muted-foreground line-through">{formatINR(p.mrp)}</span>}
            {off != null && <Badge variant="success">{off}% off MRP</Badge>}
          </div>
          <p className="text-xs text-muted-foreground">Price updated {timeAgo(p.price_updated_at)}</p>
          <div className="flex flex-wrap items-center gap-2">
            <RatingStars rating={p.recommendation_rating} size="md" />
            {p.recommendation_rating >= OWNER_RECOMMENDED_MIN_RATING && <Badge variant="gold">Owner Recommended</Badge>}
            <StockBadge qty={p.stock_qty} lowThreshold={p.low_stock_threshold} />
          </div>
        </div>
      </div>

      <Button size="lg" className="w-full" onClick={() => setSaleOpen(true)} disabled={!available}>
        {available ? 'Record sale' : 'Out of stock'}
      </Button>
      <div className="grid grid-cols-2 gap-2">
        <Button variant={compare.has(p.id) ? 'dark' : 'outline'} onClick={() => compare.toggle(p.id)} disabled={!compare.has(p.id) && compare.isFull}>
          {compare.has(p.id) ? <Check /> : <GitCompareArrows />} Compare
        </Button>
        <Button variant="outline" asChild>
          <a href={`https://wa.me/?text=${encodeURIComponent(shareText(p))}`} target="_blank" rel="noopener noreferrer">
            <Share2 /> WhatsApp
          </a>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Price comparison</CardTitle>
        </CardHeader>
        <CardContent>
          <PriceComparisonPanel shopPrice={p.selling_price} listings={p.online_listings} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Specifications</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="divide-y divide-line text-sm">
            {specRows(p).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="text-right font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <RecordSaleSheet product={p} open={saleOpen} onOpenChange={setSaleOpen} />
    </div>
  );
}

function RecordSaleSheet({ product: p, open, onOpenChange }: { product: Product; open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const [price, setPrice] = useState(String(p.selling_price));
  const [qty, setQty] = useState('1');
  const m = useMutation({
    mutationFn: () => recordSale(p.id, Number(price), Number(qty)),
    onSuccess: () => {
      toast.success('Sale recorded');
      qc.invalidateQueries({ queryKey: qk.catalog });
      qc.invalidateQueries({ queryKey: qk.mySales });
      onOpenChange(false);
    },
  });
  const priceNum = toNum(price);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent title="Record sale" description={`${p.brand_name} ${p.model} · ${p.ram_gb}/${p.storage_gb}GB`}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            m.mutate();
          }}
        >
          <div className="grid grid-cols-[1fr_7rem] gap-2">
            <Field label="Sold at" prefix="₹" type="number" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} />
            <Field label="Qty" type="number" inputMode="numeric" min={1} max={p.stock_qty} value={qty} onChange={(e) => setQty(e.target.value)} />
          </div>
          {priceNum != null && priceNum < p.selling_price && <p className="rounded-2xl bg-gold/25 px-4 py-3 text-sm font-medium text-ink">Below the listed price of {formatINR(p.selling_price)}. The system will check it against the owner's limit.</p>}
          {m.isError && (
            <p role="alert" className="px-1 text-sm font-semibold text-brand-red">
              {(m.error as Error).message}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" loading={m.isPending} disabled={!priceNum || Number(qty) < 1}>
            Confirm sale
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
