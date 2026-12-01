import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/utils';

/** Pill toasts, ported from Aitha-Communications-WebApp. API: toast(msg), toast.success(msg), toast.error(msg). */
type Tone = 'default' | 'success' | 'error';
type Item = { id: number; message: string; tone: Tone };

let items: Item[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function push(message: string, tone: Tone = 'default') {
  const id = nextId++;
  items = [...items.slice(-2), { id, message, tone }];
  emit();
  window.setTimeout(() => {
    items = items.filter((i) => i.id !== id);
    emit();
  }, tone === 'error' ? 4200 : 2800);
}

export const toast = Object.assign((message: string) => push(message), {
  success: (message: string) => push(message, 'success'),
  error: (message: string) => push(message, 'error'),
});

function useToasts() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => items,
    () => items,
  );
}

export function Toaster() {
  const list = useToasts();
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[130] flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {list.map((t) => (
          <motion.div
            key={t.id}
            layout
            role={t.tone === 'error' ? 'alert' : 'status'}
            initial={{ y: -24, scale: 0.9, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: -16, scale: 0.95, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 34 }}
            className={cn('max-w-md rounded-full px-5 py-3 text-center text-sm font-semibold text-white shadow-xl', t.tone === 'error' ? 'bg-brand-red' : 'bg-ink')}
          >
            {t.message}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
