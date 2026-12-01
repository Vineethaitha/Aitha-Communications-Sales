import { useState, type ReactNode } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react';
import { LogOut } from 'lucide-react';
import { LiveBadge, LogoLockup } from '@/components/brand';
import { IconButton } from '@/components/ui/button';
import { Kicker } from '@/components/ui/segmented';
import { useAuth } from '@/features/auth/AuthProvider';
import { cn } from '@/lib/utils';

/**
 * Aitha layout (ported from Aitha-Communications-WebApp): centred mobile
 * column, frosted sticky header with the logo lockup, sticky segmented nav
 * under it, and a lift/fade transition between routes.
 */
export function AppShell({ sub, nav, width = 'max-w-md' }: { sub: string; nav: ReactNode; width?: string }) {
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const outlet = useOutlet();
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  useMotionValueEvent(scrollY, 'change', (v) => setScrolled(v > 8));

  return (
    <div className="min-h-dvh overflow-x-clip">
      <header className={cn('sticky top-0 z-20 transition-all duration-300', scrolled ? 'bg-white/80 shadow-[0_1px_0_rgb(15_17_21/0.06)] backdrop-blur-xl' : 'bg-wash/80 backdrop-blur-xl')}>
        <div className={cn('mx-auto flex items-center justify-between gap-3 px-5 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]', width)}>
          <LogoLockup sub={sub} />
          <div className="flex items-center gap-2">
            <span className="max-[379px]:hidden">
              <LiveBadge>Live</LiveBadge>
            </span>
            <IconButton label={`Sign out${profile?.full_name ? ` (${profile.full_name})` : ''}`} onClick={signOut}>
              <LogOut size={18} />
            </IconButton>
          </div>
        </div>
      </header>
      <main className={cn('mx-auto px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))]', width)}>
        <div className="sticky top-[4.25rem] z-10 -mx-5 bg-wash/80 px-5 pb-3 pt-1 backdrop-blur-xl">{nav}</div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={location.pathname} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }} className="pt-4">
            {outlet}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

export function PageHeader({ kicker, title, description, actions }: { kicker?: string; title: ReactNode; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5">
      {kicker ? <Kicker>{kicker}</Kicker> : null}
      <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[2.1rem] font-extrabold leading-none tracking-tight">{title}</h1>
        {actions ? <div className="flex gap-2">{actions}</div> : null}
      </div>
      {description ? <p className="mt-2 text-sm text-muted-foreground">{description}</p> : null}
    </div>
  );
}
