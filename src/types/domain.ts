/**
 * Domain types. `Product` and `OnlineListing` are the salesperson-safe shapes
 * (exactly what RLS lets a salesperson read). `AdminProduct` adds the
 * confidential fields that only `product_admin_view` returns to the admin.
 */
export type AppRole = 'admin' | 'salesperson';
export type OnlinePlatform = 'amazon' | 'flipkart';
export type PriceSource = 'manual' | 'amazon_creators_api' | 'flipkart_affiliate_api';
export type PriceStatus = 'ok' | 'unavailable' | 'error' | 'not_configured';
export type RecommendationReason =
  | 'high_margin'
  | 'manufacturer_scheme'
  | 'stock_clearance'
  | 'dealer_incentive'
  | 'limited_offer'
  | 'business_priority'
  | 'other';
export type StockMovementReason = 'purchase' | 'sale' | 'adjustment' | 'return' | 'damage';

export interface Profile {
  id: string;
  full_name: string;
  role: AppRole;
  is_active: boolean;
  created_at: string;
}

export interface Brand {
  id: string;
  name: string;
}

export interface OnlineListing {
  id: string;
  product_id: string;
  platform: OnlinePlatform;
  external_id: string | null;
  url: string | null;
  source: PriceSource;
  price: number | null;
  status: PriceStatus;
  status_message: string | null;
  checked_at: string | null;
}

export interface Product {
  id: string;
  brand_id: string;
  brand_name: string;
  model: string;
  model_number: string | null;
  variant: string | null;
  ram_gb: number;
  storage_gb: number;
  processor: string | null;
  display: string | null;
  battery_mah: number | null;
  main_camera_mp: number | null;
  camera_details: string | null;
  has_5g: boolean;
  image_path: string | null;
  selling_price: number;
  mrp: number | null;
  recommendation_rating: number;
  stock_qty: number;
  low_stock_threshold: number;
  is_active: boolean;
  price_updated_at: string;
  online_listings: OnlineListing[];
}

export interface AdminProduct extends Omit<Product, 'online_listings'> {
  purchase_cost: number | null;
  min_selling_price: number | null;
  recommendation_reason: RecommendationReason | null;
  admin_notes: string | null;
  est_profit: number | null;
  margin_pct: number | null;
  created_at: string;
  updated_at: string;
}

export interface SaleRow {
  id: string;
  product_id: string;
  salesperson_id: string;
  quantity: number;
  unit_price: number;
  unit_cost: number | null;
  profit: number | null;
  sold_at: string;
  salesperson_name: string;
  product_name: string;
}

export interface StockMovement {
  id: string;
  product_id: string;
  delta: number;
  reason: StockMovementReason;
  note: string | null;
  created_at: string;
}

export const RECOMMENDATION_REASON_LABELS: Record<RecommendationReason, string> = {
  high_margin: 'Higher profit margin',
  manufacturer_scheme: 'Manufacturer promotional scheme',
  stock_clearance: 'Stock clearance',
  dealer_incentive: 'Special dealer incentive',
  limited_offer: 'Limited-period offer',
  business_priority: 'Business priority',
  other: 'Other',
};

export const RATING_MEANINGS: Record<number, string> = {
  5: 'Extremely recommended — prioritise selling',
  4: 'Highly recommended',
  3: 'Normal recommendation',
  2: 'Sell when specifically requested',
  1: 'Low priority — avoid unless necessary',
};
