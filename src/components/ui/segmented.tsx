import type { ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

const pill = 'absolute inset-0 -z-10 rounded-xl bg-white shadow-[0_2px_10px_-2px_rgb(0_0_0/0.15)]';
const spring = { type: 'spring', stiffness: 500, damping: 38 } as const;

/** Aitha segmented control with a sliding white pill. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  layoutId,
  className,
}: {
  value: T;
  options: Array<{ value: T; label: ReactNode }>;
  onChange: (v: T) => void;
  layoutId: string;
  className?: string;
}) {
  return (
    <div role="tablist" className={cn('relative grid rounded-2xl bg-ink/[0.06] p-1', className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn('relative z-0 flex h-10 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition-colors duration-200', active ? 'text-ink' : 'text-muted-foreground')}
          >
            {active ? <motion.span layoutId={layoutId} className={pill} transition={spring} /> : null}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Route-driven segmented nav (the app's main navigation). Scrolls horizontally when items don't fit. */
export function SegmentedNav({
  items,
  layoutId,
  scroll = false,
}: {
  items: Array<{ to: string; label: ReactNode; end?: boolean; badge?: number; /** Extra paths that should highlight this tab. */ alsoActive?: RegExp }>;
  layoutId: string;
  scroll?: boolean;
}) {
  const { pathname } = useLocation();
  return (
    <nav
      aria-label="Main"
      className={cn('relative rounded-2xl bg-ink/[0.06] p-1', scroll ? 'no-scrollbar flex overflow-x-auto' : 'grid')}
      style={scroll ? undefined : { gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((it) => (
        <NavLink
          key={it.to}
          to={it.to}
          end={it.end}
          className={({ isActive }) =>
            cn(
              'relative z-0 flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl text-sm font-semibold transition-colors duration-200',
              scroll && 'px-4',
              isActive || it.alsoActive?.test(pathname) ? 'text-ink' : 'text-muted-foreground',
            )
          }
        >
          {({ isActive }) => (
            <>
              {isActive || it.alsoActive?.test(pathname) ? <motion.span layoutId={layoutId} className={pill} transition={spring} /> : null}
              {it.label}
              {it.badge ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-red px-1.5 text-[11px] font-bold text-white">{it.badge}</span> : null}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

export function Chip({ active, children, onClick, className }: { active: boolean; children: ReactNode; onClick: () => void; className?: string }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      aria-pressed={active}
      className={cn('h-9 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors duration-200', active ? 'border-ink bg-ink text-white' : 'border-line bg-paper text-ink', className)}
    >
      {children}
    </motion.button>
  );
}

export function Kicker({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-[12px] font-bold uppercase tracking-[0.2em] text-brand-blue', className)}>{children}</p>;
}
