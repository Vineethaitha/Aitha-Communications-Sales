import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

const easeOutExpo = [0.16, 1, 0.3, 1] as const;

/** Word-by-word rise for display headlines. */
export function SplitWords({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <span className={cn('inline', className)} aria-label={text}>
      {words.map((word, i) => (
        <span key={`${word}-${i}`} className="inline-block overflow-hidden pb-[0.08em] align-bottom" aria-hidden="true">
          <motion.span
            className="inline-block"
            initial={{ y: '105%', rotate: 4 }}
            animate={{ y: '0%', rotate: 0 }}
            transition={{ duration: 0.8, ease: easeOutExpo, delay: delay + i * 0.07 }}
          >
            {word}
            {i < words.length - 1 ? ' ' : ''}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/** Lift-and-fade for list items; stagger by index. */
export const riseIn = (index = 0) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.45, ease: easeOutExpo, delay: Math.min(index, 8) * 0.03 },
});
