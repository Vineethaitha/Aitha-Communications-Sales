import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { brand } from '@/brand/brand';
import { cn } from '@/lib/utils';

export function LogoMark({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <span className={cn('inline-grid shrink-0 place-items-center overflow-hidden rounded-[30%] bg-white', className)} style={{ width: size, height: size }}>
      <img src={brand.logo} alt="" width={size} height={size} className="h-full w-full scale-[1.18] object-contain" />
    </span>
  );
}

export function LogoLockup({ sub = 'Communications' }: { sub?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={38} className="ring-1 ring-line" />
      <span className="leading-[1.05]">
        <span className="block text-[16px] font-bold tracking-tight text-ink">Aitha</span>
        <span className="block text-[12px] font-semibold tracking-wide text-brand-blue">{sub}</span>
      </span>
    </span>
  );
}

/** Soft red and blue light that drifts behind hero sections. */
export function Orbs({ className }: { className?: string }) {
  return (
    <div className={cn('pointer-events-none absolute inset-0 -z-10 overflow-hidden', className)} aria-hidden="true">
      <div className="orb absolute -left-24 -top-20 h-72 w-72 rounded-full bg-brand-red/25 blur-3xl" />
      <div className="orb orb-delay absolute -right-24 top-24 h-80 w-80 rounded-full bg-brand-blue/25 blur-3xl" />
      <div className="orb absolute bottom-0 left-1/3 h-48 w-48 rounded-full bg-gold/20 blur-3xl" />
    </div>
  );
}

export function LiveBadge({ children }: { children: ReactNode }) {
  return (
    <motion.span
      initial={{ y: -10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-ink shadow-sm ring-1 ring-line backdrop-blur"
    >
      <span className="live-dot" />
      {children}
    </motion.span>
  );
}
