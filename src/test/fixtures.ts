import type { Product } from '@/types/domain';

let seq = 0;
export function makeProduct(over: Partial<Product> = {}): Product {
  seq += 1;
  return {
    id: `p${seq}`,
    brand_id: 'samsung',
    brand_name: 'Samsung',
    model: `Model ${seq}`,
    model_number: null,
    variant: null,
    ram_gb: 8,
    storage_gb: 128,
    processor: 'Exynos 1380',
    display: null,
    battery_mah: 5000,
    main_camera_mp: 50,
    camera_details: null,
    has_5g: true,
    image_path: null,
    selling_price: 19000,
    mrp: null,
    recommendation_rating: 3,
    stock_qty: 5,
    low_stock_threshold: 2,
    is_active: true,
    price_updated_at: '2026-12-01T00:00:00Z',
    online_listings: [],
    ...over,
  };
}
