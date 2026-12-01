import { Smartphone } from 'lucide-react';
import { productImageUrl } from '@/lib/supabase';
import { cn } from '@/lib/utils';

export function ProductImage({ path, alt, className }: { path: string | null; alt: string; className?: string }) {
  const url = productImageUrl(path);
  return (
    <div className={cn('flex items-center justify-center overflow-hidden rounded-2xl bg-wash', className)}>
      {url ? <img src={url} alt={alt} loading="lazy" className="h-full w-full object-contain p-1" /> : <Smartphone className="h-1/2 w-1/2 text-ink/15" aria-hidden />}
    </div>
  );
}
