import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, refetchOnWindowFocus: true, retry: 1 },
  },
});

/** Central query keys so realtime + mutations invalidate consistently. */
export const qk = {
  catalog: ['catalog'] as const,
  brands: ['brands'] as const,
  adminProducts: ['admin', 'products'] as const,
  adminProduct: (id: string) => ['admin', 'products', id] as const,
  listings: (productId: string) => ['listings', productId] as const,
  stockMovements: (productId?: string) => ['admin', 'stock-movements', productId ?? 'all'] as const,
  sales: ['admin', 'sales'] as const,
  mySales: ['my-sales'] as const,
  staff: ['admin', 'staff'] as const,
  priceLog: (productId: string) => ['admin', 'price-log', productId] as const,
};
