import { motion } from 'motion/react';
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

export function RatingStars({ rating, size = 'sm', className }: { rating: number; size?: 'sm' | 'md'; className?: string }) {
  const s = size === 'sm' ? 'h-3.5 w-3.5' : 'h-5 w-5';
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} aria-label={`Owner rating ${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn(s, i <= rating ? 'fill-gold text-gold' : 'text-ink/15')} />
      ))}
    </span>
  );
}

/** Admin input: tap a star to set the rating. */
export function RatingInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Recommendation rating">
      {[1, 2, 3, 4, 5].map((i) => (
        <motion.button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={`${i} star${i > 1 ? 's' : ''}`}
          onClick={() => onChange(i)}
          whileTap={{ scale: 0.8 }}
          className="rounded-xl p-1"
        >
          <Star className={cn('h-7 w-7 transition-colors', i <= value ? 'fill-gold text-gold' : 'text-ink/15')} />
        </motion.button>
      ))}
    </div>
  );
}
