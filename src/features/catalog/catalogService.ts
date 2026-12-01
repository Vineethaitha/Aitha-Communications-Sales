import { supabase } from '@/lib/supabase';
import type { Brand, OnlineListing, Product } from '@/types/domain';

/**
 * Salesperson-safe catalog reads. Only touches tables a salesperson is allowed
 * to read (products, brands, online_listings). The whole active catalog of a
 * single shop is small (hundreds of rows), so we fetch it once and filter/rank
 * in memory — this is what makes search feel instant.
 */
const PRODUCT_COLUMNS =
  'id, brand_id, model, model_number, variant, ram_gb, storage_gb, processor, display, battery_mah, main_camera_mp, camera_details, has_5g, image_path, selling_price, mrp, recommendation_rating, stock_qty, low_stock_threshold, is_active, price_updated_at, brands(name), online_listings(*)';

type ProductRow = Omit<Product, 'brand_name' | 'online_listings'> & {
  brands: { name: string } | null;
  online_listings: OnlineListing[] | null;
};

const toNumber = (v: unknown) => (v == null ? null : Number(v));

export function mapProductRow(r: ProductRow): Product {
  const { brands, online_listings, ...rest } = r;
  return {
    ...rest,
    selling_price: Number(rest.selling_price),
    mrp: toNumber(rest.mrp),
    main_camera_mp: toNumber(rest.main_camera_mp),
    brand_name: brands?.name ?? '',
    online_listings: (online_listings ?? []).map((l) => ({ ...l, price: toNumber(l.price) })),
  };
}

export async function fetchCatalog(): Promise<Product[]> {
  const { data, error } = await supabase.from('products').select(PRODUCT_COLUMNS).eq('is_active', true).order('model');
  if (error) throw error;
  return (data as unknown as ProductRow[]).map(mapProductRow);
}

export async function fetchBrands(): Promise<Brand[]> {
  const { data, error } = await supabase.from('brands').select('id, name').order('name');
  if (error) throw error;
  return data;
}

export async function recordSale(productId: string, unitPrice: number, quantity = 1): Promise<string> {
  const { data, error } = await supabase.rpc('record_sale', { p_product_id: productId, p_unit_price: unitPrice, p_quantity: quantity });
  if (error) throw error;
  return data as string;
}

export async function fetchMySales(userId: string) {
  const { data, error } = await supabase
    .from('sales')
    .select('id, product_id, quantity, unit_price, sold_at')
    .eq('salesperson_id', userId)
    .order('sold_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data.map((s) => ({ ...s, unit_price: Number(s.unit_price) }));
}
