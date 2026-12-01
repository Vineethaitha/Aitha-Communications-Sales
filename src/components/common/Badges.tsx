import { Award, Layers, Sparkles, ThumbsUp } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { RANK_LABEL_TEXT, type RankLabel } from '@/features/recommendation/ranking';

export function RankBadge({ label }: { label: RankLabel }) {
  const map = {
    top_pick: { variant: 'hot' as const, icon: <Award /> },
    owner_recommended: { variant: 'gold' as const, icon: <ThumbsUp /> },
    best_match: { variant: 'default' as const, icon: <Sparkles /> },
    alternative: { variant: 'secondary' as const, icon: <Layers /> },
  }[label];
  return (
    <Badge variant={map.variant}>
      {map.icon}
      {RANK_LABEL_TEXT[label]}
    </Badge>
  );
}

export function StockBadge({ qty, lowThreshold }: { qty: number; lowThreshold: number }) {
  if (qty <= 0) return <Badge variant="destructive">Out of stock</Badge>;
  if (qty <= lowThreshold) return <Badge variant="warning">Only {qty} left</Badge>;
  return <Badge variant="secondary">In stock · {qty}</Badge>;
}
