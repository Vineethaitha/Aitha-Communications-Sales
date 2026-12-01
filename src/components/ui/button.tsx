import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { motion, type HTMLMotionProps } from 'motion/react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/** Aitha button: rounded-2xl, spring tap, red primary with glow + shine. */
export const buttonVariants = cva(
  'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-2xl font-semibold transition-colors duration-200 disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-[18px] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'shine overflow-hidden bg-brand-red text-white shadow-[0_12px_30px_-10px_rgb(237_0_23/0.65)] hover:bg-brand-red-deep',
        dark: 'bg-ink text-white shadow-[0_12px_30px_-12px_rgb(15_17_21/0.6)] hover:bg-black',
        destructive: 'bg-brand-red/10 text-brand-red hover:bg-brand-red/15',
        outline: 'border border-line bg-paper text-ink hover:border-ink/20',
        secondary: 'bg-ink/[0.06] text-ink hover:bg-ink/10',
        ghost: 'text-ink hover:bg-ink/5',
        link: 'text-brand-blue underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-12 px-5 text-[15px]',
        sm: 'h-10 rounded-xl px-4 text-sm',
        lg: 'h-14 px-6 text-[17px]',
        icon: 'h-11 w-11 rounded-full',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cn('spin-fast spin-quick inline-block h-5 w-5 rounded-full border-2 border-current border-r-transparent', className)} aria-hidden="true" />;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }, ref) => {
  const classes = cn(buttonVariants({ variant, size }), className);
  if (asChild) {
    return (
      <Slot ref={ref} className={classes} {...props}>
        {children}
      </Slot>
    );
  }
  const off = disabled || loading;
  return (
    <motion.button
      ref={ref}
      whileTap={off ? undefined : { scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 600, damping: 30 }}
      className={classes}
      disabled={off}
      {...(props as HTMLMotionProps<'button'>)}
    >
      {loading ? <Spinner /> : null}
      {children}
    </motion.button>
  );
});
Button.displayName = 'Button';

export function IconButton({ className, children, label, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-full bg-paper text-ink ring-1 ring-line transition-transform duration-150 active:scale-90', className)}
      {...props}
    >
      {children}
    </button>
  );
}
