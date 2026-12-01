import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LogoMark } from '@/components/brand';

/** Aitha loader: spinning red/blue ring around a breathing logo. */
export function Loading({ label = 'Loading…', className }: { label?: string; className?: string }) {
  return (
    <div className={className ?? 'flex flex-col items-center py-24'} role="status" aria-label={label}>
      <div className="relative grid h-20 w-20 place-items-center">
        <span className="spin-fast absolute inset-0 rounded-full border-2 border-brand-red/80 border-b-transparent border-l-brand-blue/80" />
        <motion.span animate={{ scale: [1, 0.9, 1] }} transition={{ duration: 1.2, repeat: Infinity }}>
          <LogoMark size={44} />
        </motion.span>
      </div>
      <p className="mt-5 text-sm font-semibold text-muted-foreground">{label}</p>
    </div>
  );
}

export function EmptyState({ title, description, action, icon }: { title: string; description?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center rounded-[2rem] border border-dashed border-line px-6 py-12 text-center"
    >
      <div className="text-muted-foreground [&_svg]:h-8 [&_svg]:w-8">{icon ?? <Inbox />}</div>
      <p className="mt-4 font-semibold">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action ? <div className="mt-5">{action}</div> : null}
    </motion.div>
  );
}

function messageOf(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error && 'message' in error) return String((error as { message: unknown }).message);
  return 'Something went wrong';
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="py-16 text-center">
      <p className="text-3xl font-bold tracking-tight">Couldn't load this</p>
      <p className="mt-2 text-muted-foreground">{messageOf(error)}</p>
      {onRetry && (
        <Button className="mt-8 w-full max-w-xs" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function CardListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex gap-3 rounded-[1.6rem] bg-paper p-3 ring-1 ring-line">
          <div className="skeleton h-24 w-20 shrink-0 rounded-2xl" />
          <div className="flex flex-1 flex-col gap-2 py-1">
            <div className="skeleton h-4 w-3/4 rounded-full" />
            <div className="skeleton h-3 w-1/2 rounded-full" />
            <div className="skeleton mt-auto h-6 w-1/3 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
