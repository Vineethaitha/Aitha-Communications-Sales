import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold [&_svg]:size-3', {
  variants: {
    variant: {
      default: 'bg-brand-blue/10 text-brand-blue',
      hot: 'bg-brand-red text-white shadow-[0_8px_20px_-8px_rgb(237_0_23/0.7)]',
      gold: 'bg-gold/30 text-ink',
      secondary: 'bg-wash text-muted-foreground ring-1 ring-line',
      success: 'bg-emerald-500/12 text-emerald-700',
      warning: 'bg-gold/30 text-ink',
      destructive: 'bg-brand-red/10 text-brand-red',
      outline: 'text-ink ring-1 ring-line',
    },
  },
  defaultVariants: { variant: 'default' },
});

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}
export const Badge = ({ className, variant, ...props }: BadgeProps) => <span className={cn(badgeVariants({ variant }), className)} {...props} />;
