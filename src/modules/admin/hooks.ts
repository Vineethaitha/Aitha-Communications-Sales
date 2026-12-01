import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import { qk } from '@/lib/queryClient';
import * as svc from '@/features/admin-data/adminService';

export const useAdminProducts = () => useQuery({ queryKey: qk.adminProducts, queryFn: svc.fetchAdminProducts });
export const useAdminProduct = (id: string | undefined) =>
  useQuery({ queryKey: qk.adminProduct(id ?? 'new'), queryFn: () => svc.fetchAdminProduct(id!), enabled: !!id });
export const useSales = (days = 90) => useQuery({ queryKey: [...qk.sales, days], queryFn: () => svc.fetchSales(days) });
export const useStaff = () => useQuery({ queryKey: qk.staff, queryFn: svc.fetchStaff });
export const useStockMovements = (productId?: string) => useQuery({ queryKey: qk.stockMovements(productId), queryFn: () => svc.fetchStockMovements(productId) });

/** Invalidate everything a catalog change can affect (admin + salesperson caches). */
export function useInvalidateCatalog() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['admin'] });
    qc.invalidateQueries({ queryKey: qk.catalog });
    qc.invalidateQueries({ queryKey: qk.brands });
    qc.invalidateQueries({ queryKey: ['listings'] });
  };
}

export function useQuickUpdate() {
  const invalidate = useInvalidateCatalog();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Parameters<typeof svc.quickUpdateProduct>[1] }) => svc.quickUpdateProduct(id, patch),
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useAdjustStock() {
  const invalidate = useInvalidateCatalog();
  return useMutation({
    mutationFn: (a: { productId: string; delta: number; reason: Parameters<typeof svc.adjustStock>[2]; note?: string }) => svc.adjustStock(a.productId, a.delta, a.reason, a.note),
    onSuccess: (qty) => {
      toast.success(`Stock updated · now ${qty}`);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
