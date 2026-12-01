import { createContext, useContext, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import { cn } from '@/lib/utils';

/**
 * Aitha bottom sheet: slides up, drag the handle down to close, centred card on
 * larger screens. Radix Dialog underneath for focus trap, Escape and aria.
 */
const OpenCtx = createContext<{ open: boolean; onOpenChange: (o: boolean) => void }>({ open: false, onOpenChange: () => {} });

export function Sheet({ open, onOpenChange, children }: { open: boolean; onOpenChange: (o: boolean) => void; children: ReactNode }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <OpenCtx.Provider value={{ open, onOpenChange }}>{children}</OpenCtx.Provider>
    </Dialog.Root>
  );
}

export function SheetContent({ title, description, children, className }: { title: string; description?: string; children: ReactNode; className?: string }) {
  const { open, onOpenChange } = useContext(OpenCtx);
  const drag = useDragControls();
  return (
    <AnimatePresence>
      {open ? (
        <Dialog.Portal forceMount>
          <Dialog.Overlay asChild forceMount>
            <motion.div className="fixed inset-0 z-[80] bg-ink/50 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          </Dialog.Overlay>
          <div className="pointer-events-none fixed inset-0 z-[81] flex items-end justify-center sm:items-center">
            <Dialog.Content asChild forceMount>
              <motion.div
                className={cn('pointer-events-auto relative flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-[2rem] bg-paper shadow-2xl outline-none sm:mb-6 sm:rounded-[2rem]', className)}
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', stiffness: 420, damping: 40 }}
                drag="y"
                dragControls={drag}
                dragListener={false}
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0, bottom: 0.6 }}
                onDragEnd={(_, info) => {
                  if (info.offset.y > 110 || info.velocity.y > 600) onOpenChange(false);
                }}
              >
                <div className="cursor-grab touch-none px-5 pt-3 active:cursor-grabbing" onPointerDown={(e) => drag.start(e)}>
                  <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-line" />
                  <Dialog.Title className="text-[1.6rem] font-bold leading-tight tracking-tight text-ink">{title}</Dialog.Title>
                  {description ? (
                    <Dialog.Description className="mt-1 text-sm text-muted-foreground">{description}</Dialog.Description>
                  ) : (
                    <Dialog.Description className="sr-only">{title}</Dialog.Description>
                  )}
                </div>
                <div className="overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">{children}</div>
              </motion.div>
            </Dialog.Content>
          </div>
        </Dialog.Portal>
      ) : null}
    </AnimatePresence>
  );
}
