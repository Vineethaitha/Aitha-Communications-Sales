import { cn } from '@/lib/utils';
export const Skeleton = ({ className }: { className?: string }) => <div className={cn('skeleton rounded-2xl', className)} aria-hidden="true" />;
