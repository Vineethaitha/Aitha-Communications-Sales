import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { qk } from '@/lib/queryClient';
import { fetchBrands, fetchCatalog } from './catalogService';

export function useCatalog() {
  return useQuery({ queryKey: qk.catalog, queryFn: fetchCatalog });
}

export function useBrands() {
  return useQuery({ queryKey: qk.brands, queryFn: fetchBrands, staleTime: 5 * 60_000 });
}

/**
 * Live updates: when the owner changes a price, rating, stock level or online
 * price, every open screen refetches within a second. Realtime respects RLS.
 */
export function useCatalogRealtime() {
  const qc = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel('catalog-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => {
        qc.invalidateQueries({ queryKey: qk.catalog });
        qc.invalidateQueries({ queryKey: ['admin'] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'online_listings' }, () => {
        qc.invalidateQueries({ queryKey: qk.catalog });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [qc]);
}
