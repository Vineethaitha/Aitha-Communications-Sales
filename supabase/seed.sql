-- DEMO catalog for trying the app locally. Prices, costs and specs here are
-- illustrative sample values for the shop's OWN data — replace with real data.
-- Deliberately NO online (Amazon/Flipkart) prices: those must come from a
-- verified source (admin check or an approved API), never from seed data.

insert into public.brands (name) values ('Samsung'), ('Xiaomi'), ('Motorola'), ('Vivo'), ('OnePlus'), ('Realme')
on conflict (name) do nothing;

begin;

create temp table seed_rows (brand text, model text, model_number text, ram int, storage int, processor text, display text, battery int, cam numeric, has5g boolean, price numeric, mrp numeric, rating int, stock int, cost numeric, minp numeric, reason public.recommendation_reason) on commit drop;

insert into seed_rows
  values
  ('Samsung',  'Galaxy M35 5G',  'SM-M356B', 8, 128, 'Exynos 1380',          '6.6" FHD+ sAMOLED 120Hz', 6000, 50.0, true, 19499, 24999, 5, 6, 17000, 18800, 'manufacturer_scheme'::public.recommendation_reason),
  ('Xiaomi',   'Redmi Note 13 5G', '2312DRAABI', 8, 128, 'Dimensity 6080',    '6.67" FHD+ AMOLED 120Hz', 5000, 108.0, true, 18999, 22999, 3, 4, 17200, 18400, null),
  ('Motorola', 'Moto G85 5G',    'XT2427-3', 8, 128, 'Snapdragon 6s Gen 3',  '6.67" pOLED 120Hz',       5000, 50.0, true, 17999, 20999, 2, 3, 16500, 17500, null),
  ('Vivo',     'T3 5G',          'V2334',    8, 128, 'Dimensity 7200',       '6.67" AMOLED 120Hz',      5000, 50.0, true, 19999, 22999, 4, 2, 17600, 19200, 'dealer_incentive'),
  ('OnePlus',  'Nord CE4 Lite 5G','CPH2621', 8, 128, 'Snapdragon 695',       '6.67" AMOLED 120Hz',      5500, 50.0, true, 19999, 20999, 3, 0, 18300, 19500, null),
  ('Realme',   'Narzo 70x 5G',   'RMX3998',  6, 128, 'Dimensity 6100+',      '6.72" FHD+ 120Hz',        5000, 50.0, true, 12999, 15999, 4, 5, 11300, 12400, 'stock_clearance'),
  ('Samsung',  'Galaxy A35 5G',  'SM-A356E', 8, 256, 'Exynos 1380',          '6.6" sAMOLED 120Hz',      5000, 50.0, true, 30999, 33999, 3, 2, 28400, 29900, null),
  ('Xiaomi',   'Redmi 13C',      '23108RN04Y',4, 128, 'Helio G85',           '6.74" HD+ 90Hz',          5000, 50.0, false, 8499, 10999, 2, 7, 7600, 8100, null);

insert into public.products (brand_id, model, model_number, ram_gb, storage_gb, processor, display, battery_mah, main_camera_mp, has_5g, selling_price, mrp, recommendation_rating, stock_qty)
select b.id, r.model, r.model_number, r.ram, r.storage, r.processor, r.display, r.battery, r.cam, r.has5g, r.price, r.mrp, r.rating, r.stock
from seed_rows r join public.brands b on b.name = r.brand
on conflict do nothing;

-- Separate statement so it sees the confidential rows created by the trigger.
update public.product_confidential c
   set purchase_cost = r.cost, min_selling_price = r.minp, recommendation_reason = r.reason
  from seed_rows r
  join public.brands b on b.name = r.brand
  join public.products p on p.brand_id = b.id and p.model = r.model and p.ram_gb = r.ram and p.storage_gb = r.storage
 where c.product_id = p.id;

commit;
