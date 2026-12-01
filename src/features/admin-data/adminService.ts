/**
 * ADMIN-ONLY data access. Imported only from src/modules/admin. Every call
 * here is also protected server-side by RLS (is_admin()); a salesperson
 * calling these functions gets empty results or permission errors.
 */
import { supabase, PRODUCT_IMAGES_BUCKET } from '@/lib/supabase';
import type { AdminProduct, OnlineListing, OnlinePlatform, Profile, SaleRow, StockMovement, StockMovementReason } from '@/types/domain';
import type { ProductFormValues } from './productSchema';

const num = (v: unknown) => (v == null ? null : Number(v));

function mapAdminProduct(r: Record<string, unknown>): AdminProduct {
  return {
    ...(r as unknown as AdminProduct),
    selling_price: Number(r.selling_price),
    mrp: num(r.mrp),
    main_camera_mp: num(r.main_camera_mp),
    purchase_cost: num(r.purchase_cost),
    min_selling_price: num(r.min_selling_price),
    est_profit: num(r.est_profit),
    margin_pct: num(r.margin_pct),
  };
}

export async function fetchAdminProducts(): Promise<AdminProduct[]> {
  const { data, error } = await supabase.from('product_admin_view').select('*').order('brand_name').order('model');
  if (error) throw error;
  return data.map(mapAdminProduct);
}

export async function fetchAdminProduct(id: string): Promise<AdminProduct> {
  const { data, error } = await supabase.from('product_admin_view').select('*').eq('id', id).single();
  if (error) throw error;
  return mapAdminProduct(data);
}

/** Create or update a product and its confidential row. */
export async function saveProduct(values: ProductFormValues, id?: string): Promise<string> {
  const publicFields = {
    brand_id: values.brand_id,
    model: values.model.trim(),
    model_number: values.model_number?.trim() || null,
    variant: values.variant?.trim() || null,
    ram_gb: values.ram_gb,
    storage_gb: values.storage_gb,
    processor: values.processor?.trim() || null,
    display: values.display?.trim() || null,
    battery_mah: values.battery_mah ?? null,
    main_camera_mp: values.main_camera_mp ?? null,
    camera_details: values.camera_details?.trim() || null,
    has_5g: values.has_5g,
    image_path: values.image_path ?? null,
    selling_price: values.selling_price,
    mrp: values.mrp ?? null,
    recommendation_rating: values.recommendation_rating,
    low_stock_threshold: values.low_stock_threshold,
    is_active: values.is_active,
  };

  let productId = id;
  if (id) {
    const { error } = await supabase.from('products').update(publicFields).eq('id', id);
    if (error) throw error;
  } else {
    const { data, error } = await supabase
      .from('products')
      .insert({ ...publicFields, stock_qty: 0 })
      .select('id')
      .single();
    if (error) throw error;
    productId = data.id;
  }

  // Confidential row is auto-created by trigger; update it.
  const { error: cErr } = await supabase
    .from('product_confidential')
    .update({
      purchase_cost: values.purchase_cost ?? null,
      min_selling_price: values.min_selling_price ?? null,
      recommendation_reason: values.recommendation_reason ?? null,
      admin_notes: values.admin_notes?.trim() || null,
    })
    .eq('product_id', productId!);
  if (cErr) throw cErr;

  // Opening stock for a new product goes through adjust_stock so it is logged.
  if (!id && values.opening_stock && values.opening_stock > 0) {
    await adjustStock(productId!, values.opening_stock, 'purchase', 'Opening stock');
  }
  return productId!;
}

export async function quickUpdateProduct(id: string, patch: { selling_price?: number; recommendation_rating?: number; is_active?: boolean }) {
  const { error } = await supabase.from('products').update(patch).eq('id', id);
  if (error) throw error;
}

export async function quickUpdateConfidential(productId: string, patch: { recommendation_reason?: string | null }) {
  const { error } = await supabase.from('product_confidential').update(patch).eq('product_id', productId);
  if (error) throw error;
}

export async function deleteProduct(id: string) {
  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) {
    // FK from sales prevents deleting sold products — deactivate instead.
    if (error.code === '23503') throw new Error('This phone has sales history, so it cannot be deleted. Deactivate it instead.');
    throw error;
  }
}

export async function uploadProductImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file');
  if (file.size > 5 * 1024 * 1024) throw new Error('Image must be under 5 MB');
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const path = `products/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).upload(path, file, { cacheControl: '31536000', upsert: false });
  if (error) throw error;
  return path;
}

// Brands ---------------------------------------------------------------------
export async function createBrand(name: string) {
  const { data, error } = await supabase.from('brands').insert({ name: name.trim() }).select('id, name').single();
  if (error) {
    if (error.code === '23505') throw new Error('That brand already exists');
    throw error;
  }
  return data;
}

// Inventory ------------------------------------------------------------------
export async function adjustStock(productId: string, delta: number, reason: StockMovementReason, note?: string): Promise<number> {
  const { data, error } = await supabase.rpc('adjust_stock', { p_product_id: productId, p_delta: delta, p_reason: reason, p_note: note ?? null });
  if (error) throw error;
  return data as number;
}

export async function fetchStockMovements(productId?: string): Promise<StockMovement[]> {
  let q = supabase.from('stock_movements').select('*').order('created_at', { ascending: false }).limit(100);
  if (productId) q = q.eq('product_id', productId);
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

// Sales / analytics -----------------------------------------------------------
export async function fetchSales(sinceDays = 90): Promise<SaleRow[]> {
  const since = new Date(Date.now() - sinceDays * 86_400_000).toISOString();
  const { data, error } = await supabase.from('sales_admin_view').select('*').gte('sold_at', since).order('sold_at', { ascending: false });
  if (error) throw error;
  return data.map((s) => ({ ...s, unit_price: Number(s.unit_price), unit_cost: num(s.unit_cost), profit: num(s.profit) }));
}

export async function fetchPriceLog(productId: string) {
  const { data, error } = await supabase.from('price_change_log').select('*').eq('product_id', productId).order('changed_at', { ascending: false }).limit(50);
  if (error) throw error;
  return data as Array<{ id: number; field: string; old_value: number | null; new_value: number | null; changed_at: string }>;
}

// Staff ----------------------------------------------------------------------
export async function fetchStaff(): Promise<Profile[]> {
  const { data, error } = await supabase.from('profiles').select('*').order('created_at');
  if (error) throw error;
  return data;
}

export async function updateStaff(id: string, patch: Partial<Pick<Profile, 'role' | 'is_active' | 'full_name'>>) {
  const { error } = await supabase.from('profiles').update(patch).eq('id', id);
  if (error) throw error;
}

// Online listings / prices --------------------------------------------------
export async function fetchListings(productId: string): Promise<OnlineListing[]> {
  const { data, error } = await supabase.from('online_listings').select('*').eq('product_id', productId);
  if (error) throw error;
  return data.map((l) => ({ ...l, price: num(l.price) }));
}

/**
 * Save the product match (ASIN/FSN + URL) and, optionally, a price the owner
 * has personally verified on the website just now (source = 'manual').
 */
export async function saveListing(
  productId: string,
  platform: OnlinePlatform,
  input: { external_id: string | null; url: string | null; verifiedPrice: number | null },
) {
  const row: Record<string, unknown> = {
    product_id: productId,
    platform,
    external_id: input.external_id,
    url: input.url,
  };
  if (input.verifiedPrice != null) {
    Object.assign(row, { price: input.verifiedPrice, source: 'manual', status: 'ok', status_message: null, checked_at: new Date().toISOString() });
  }
  const { error } = await supabase.from('online_listings').upsert(row, { onConflict: 'product_id,platform' });
  if (error) throw error;
}

export async function markListingUnavailable(productId: string, platform: OnlinePlatform) {
  const { error } = await supabase
    .from('online_listings')
    .upsert(
      { product_id: productId, platform, price: null, status: 'unavailable', status_message: 'Not sold on this platform', checked_at: new Date().toISOString(), source: 'manual' },
      { onConflict: 'product_id,platform' },
    );
  if (error) throw error;
}

/** Ask the Edge Function to refresh prices from configured API providers. */
export async function refreshOnlinePrices(productIds?: string[]) {
  const { data, error } = await supabase.functions.invoke('refresh-online-prices', { body: { productIds } });
  if (error) throw error;
  return data as { checked: number; updated: number; results: Array<{ product_id: string; platform: string; status: string; message?: string }> };
}
