-- =============================================================================
-- Smart Mobile Store — core schema, roles and Row Level Security
--
-- SECURITY MODEL
--   * Confidential business data (purchase cost, minimum selling price, private
--     recommendation reason, admin notes) lives ONLY in `product_confidential`,
--     which has admin-only RLS. Salespeople can never read it, regardless of
--     what the frontend does.
--   * `products` holds only data a salesperson is allowed to see.
--   * Role is stored in `profiles.role` and checked through SECURITY DEFINER
--     helpers (`is_admin()`, `is_staff()`); users cannot change their own role.
--   * Anonymous (logged-out) users get no access to anything.
-- =============================================================================


-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('admin', 'salesperson');

create type public.recommendation_reason as enum (
  'high_margin',
  'manufacturer_scheme',
  'stock_clearance',
  'dealer_incentive',
  'limited_offer',
  'business_priority',
  'other'
);

create type public.online_platform as enum ('amazon', 'flipkart');

-- 'manual' = price verified by the admin by hand; the others are API providers.
create type public.price_source as enum ('manual', 'amazon_creators_api', 'flipkart_affiliate_api');

create type public.price_status as enum ('ok', 'unavailable', 'error', 'not_configured');

create type public.stock_movement_reason as enum ('purchase', 'sale', 'adjustment', 'return', 'damage');

-- ---------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  role        public.app_role not null default 'salesperson',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Role helpers. SECURITY DEFINER so they can read profiles without recursing
-- through profiles' own RLS policies. search_path pinned to avoid hijacking.
create or replace function public.current_role_name()
returns public.app_role
language sql stable security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(public.current_role_name() = 'admin', false)
$$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.current_role_name() is not null
$$;

-- New auth users become (active) salespeople. The first admin is promoted
-- manually in SQL (see README). Accounts are created by the owner via the
-- Supabase dashboard; public sign-up should be disabled.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1), ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------
create table public.brands (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (length(trim(name)) > 0),
  created_at  timestamptz not null default now()
);

-- Everything in this table is visible to salespeople. DO NOT add confidential
-- columns here — put them in product_confidential.
create table public.products (
  id                      uuid primary key default gen_random_uuid(),
  brand_id                uuid not null references public.brands (id) on delete restrict,
  model                   text not null check (length(trim(model)) > 0),
  model_number            text,
  variant                 text,           -- e.g. colour / edition
  ram_gb                  smallint not null check (ram_gb > 0),
  storage_gb              smallint not null check (storage_gb > 0),
  processor               text,
  display                 text,
  battery_mah             integer check (battery_mah > 0),
  main_camera_mp          numeric(5,1) check (main_camera_mp > 0),
  camera_details          text,
  has_5g                  boolean not null default false,
  image_path              text,           -- object path in the product-images bucket
  selling_price           numeric(10,2) not null check (selling_price > 0),
  mrp                     numeric(10,2) check (mrp > 0),
  recommendation_rating   smallint not null default 3 check (recommendation_rating between 1 and 5),
  stock_qty               integer not null default 0 check (stock_qty >= 0),
  low_stock_threshold     integer not null default 2 check (low_stock_threshold >= 0),
  is_active               boolean not null default true,
  price_updated_at        timestamptz not null default now(),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  unique nulls not distinct (brand_id, model, ram_gb, storage_gb, variant)
);

create index products_price_idx on public.products (selling_price) where is_active;
create index products_brand_idx on public.products (brand_id);

-- Admin-only data. 1:1 with products.
create table public.product_confidential (
  product_id              uuid primary key references public.products (id) on delete cascade,
  purchase_cost           numeric(10,2) check (purchase_cost >= 0),
  min_selling_price       numeric(10,2) check (min_selling_price > 0),
  recommendation_reason   public.recommendation_reason,
  admin_notes             text,
  updated_at              timestamptz not null default now()
);

-- Online listing per platform: the product match (ASIN / FSN / URL) and the
-- latest cached price. Prices are only ever written by the admin (manual) or by
-- the refresh-online-prices Edge Function (service role). Never fabricated:
-- when no verified price exists, `price` is NULL and `status` explains why.
create table public.online_listings (
  id              uuid primary key default gen_random_uuid(),
  product_id      uuid not null references public.products (id) on delete cascade,
  platform        public.online_platform not null,
  external_id     text,               -- ASIN (Amazon) or FSN (Flipkart)
  url             text check (url is null or url ~* '^https://'),
  source          public.price_source not null default 'manual',
  price           numeric(10,2) check (price > 0),
  status          public.price_status not null default 'unavailable',
  status_message  text,
  checked_at      timestamptz,        -- when the price was last verified
  updated_at      timestamptz not null default now(),
  unique (product_id, platform)
);

-- ---------------------------------------------------------------------------
-- Inventory, sales, audit
-- ---------------------------------------------------------------------------
create table public.stock_movements (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  delta       integer not null check (delta <> 0),
  reason      public.stock_movement_reason not null,
  note        text,
  created_by  uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);
create index stock_movements_product_idx on public.stock_movements (product_id, created_at desc);

create table public.sales (
  id              uuid primary key default gen_random_uuid(),
  product_id      uuid not null references public.products (id) on delete restrict,
  salesperson_id  uuid not null references public.profiles (id) on delete restrict,
  quantity        integer not null default 1 check (quantity > 0),
  unit_price      numeric(10,2) not null check (unit_price > 0),
  sold_at         timestamptz not null default now()
);
create index sales_sold_at_idx on public.sales (sold_at desc);
create index sales_product_idx on public.sales (product_id);
create index sales_person_idx on public.sales (salesperson_id);

-- Snapshot of purchase cost at time of sale so historical profit stays correct.
-- Separate admin-only table (same pattern as product_confidential).
create table public.sale_costs (
  sale_id    uuid primary key references public.sales (id) on delete cascade,
  unit_cost  numeric(10,2)
);

-- Audit log of every price change (selling/MRP/cost/min). Admin-only.
create table public.price_change_log (
  id          bigint generated always as identity primary key,
  product_id  uuid not null references public.products (id) on delete cascade,
  field       text not null,
  old_value   numeric(10,2),
  new_value   numeric(10,2),
  changed_by  uuid default auth.uid(),
  changed_at  timestamptz not null default now()
);
create index price_change_log_product_idx on public.price_change_log (product_id, changed_at desc);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();
create trigger product_confidential_touch before update on public.product_confidential
  for each row execute function public.touch_updated_at();
create trigger online_listings_touch before update on public.online_listings
  for each row execute function public.touch_updated_at();

-- Every product gets a confidential row so admin edits are always UPDATEs.
create or replace function public.create_confidential_row()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.product_confidential (product_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;
create trigger products_create_confidential after insert on public.products
  for each row execute function public.create_confidential_row();

-- Price audit + price_updated_at maintenance on products.
create or replace function public.log_product_price_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.selling_price is distinct from old.selling_price then
    insert into public.price_change_log (product_id, field, old_value, new_value)
    values (new.id, 'selling_price', old.selling_price, new.selling_price);
    new.price_updated_at := now();
  end if;
  if new.mrp is distinct from old.mrp then
    insert into public.price_change_log (product_id, field, old_value, new_value)
    values (new.id, 'mrp', old.mrp, new.mrp);
    new.price_updated_at := now();
  end if;
  return new;
end;
$$;
create trigger products_price_audit before update on public.products
  for each row execute function public.log_product_price_change();

create or replace function public.log_confidential_price_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.purchase_cost is distinct from old.purchase_cost then
    insert into public.price_change_log (product_id, field, old_value, new_value)
    values (new.product_id, 'purchase_cost', old.purchase_cost, new.purchase_cost);
  end if;
  if new.min_selling_price is distinct from old.min_selling_price then
    insert into public.price_change_log (product_id, field, old_value, new_value)
    values (new.product_id, 'min_selling_price', old.min_selling_price, new.min_selling_price);
  end if;
  return new;
end;
$$;
create trigger product_confidential_price_audit before update on public.product_confidential
  for each row execute function public.log_confidential_price_change();

-- ---------------------------------------------------------------------------
-- RPCs (business operations that must be atomic / validated server-side)
-- ---------------------------------------------------------------------------

-- Admin: adjust stock and record the movement atomically.
create or replace function public.adjust_stock(
  p_product_id uuid,
  p_delta integer,
  p_reason public.stock_movement_reason,
  p_note text default null
) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_new_qty integer;
begin
  if not public.is_admin() then
    raise exception 'Only the admin can adjust stock' using errcode = '42501';
  end if;
  if p_delta = 0 then
    raise exception 'Stock change cannot be zero';
  end if;

  update public.products
     set stock_qty = stock_qty + p_delta
   where id = p_product_id
  returning stock_qty into v_new_qty;

  if v_new_qty is null then
    raise exception 'Product not found';
  end if;

  insert into public.stock_movements (product_id, delta, reason, note)
  values (p_product_id, p_delta, p_reason, p_note);

  return v_new_qty;
exception
  when check_violation then
    raise exception 'Stock cannot go below zero';
end;
$$;

-- Staff: record a sale. Validates stock and the confidential minimum price on
-- the server, without ever returning the minimum price to the caller.
create or replace function public.record_sale(
  p_product_id uuid,
  p_unit_price numeric,
  p_quantity integer default 1
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_product public.products;
  v_conf public.product_confidential;
  v_sale_id uuid;
begin
  if not public.is_staff() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity < 1 then
    raise exception 'Quantity must be at least 1';
  end if;

  select * into v_product from public.products where id = p_product_id and is_active for update;
  if not found then
    raise exception 'Product not available';
  end if;
  if v_product.stock_qty < p_quantity then
    raise exception 'Not enough stock (only % available)', v_product.stock_qty;
  end if;

  select * into v_conf from public.product_confidential where product_id = p_product_id;
  if v_conf.min_selling_price is not null and p_unit_price < v_conf.min_selling_price then
    raise exception 'This price is below the authorised minimum. Please check with the owner.'
      using errcode = 'P0001';
  end if;

  insert into public.sales (product_id, salesperson_id, quantity, unit_price)
  values (p_product_id, auth.uid(), p_quantity, p_unit_price)
  returning id into v_sale_id;
  insert into public.sale_costs (sale_id, unit_cost) values (v_sale_id, v_conf.purchase_cost);

  update public.products set stock_qty = stock_qty - p_quantity where id = p_product_id;
  insert into public.stock_movements (product_id, delta, reason, note, created_by)
  values (p_product_id, -p_quantity, 'sale', 'sale ' || v_sale_id, auth.uid());

  return v_sale_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin-only views. security_invoker => the caller's RLS applies, and the
-- explicit is_admin() filter makes them return nothing to salespeople even
-- if grants are later loosened by mistake.
-- ---------------------------------------------------------------------------
create view public.product_admin_view
with (security_invoker = true) as
select
  p.*,
  b.name as brand_name,
  c.purchase_cost,
  c.min_selling_price,
  c.recommendation_reason,
  c.admin_notes,
  (p.selling_price - c.purchase_cost)                                         as est_profit,
  case when p.selling_price > 0 and c.purchase_cost is not null
       then round(((p.selling_price - c.purchase_cost) / p.selling_price) * 100, 2) end as margin_pct
from public.products p
join public.brands b on b.id = p.brand_id
left join public.product_confidential c on c.product_id = p.id
where public.is_admin();

create view public.sales_admin_view
with (security_invoker = true) as
select
  s.*,
  sc.unit_cost,
  (s.unit_price - sc.unit_cost) * s.quantity as profit,
  pr.full_name as salesperson_name,
  b.name || ' ' || p.model as product_name
from public.sales s
left join public.sale_costs sc on sc.sale_id = s.id
join public.products p on p.id = s.product_id
join public.brands b on b.id = p.brand_id
join public.profiles pr on pr.id = s.salesperson_id
where public.is_admin();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles              enable row level security;
alter table public.brands                enable row level security;
alter table public.products              enable row level security;
alter table public.product_confidential  enable row level security;
alter table public.online_listings       enable row level security;
alter table public.stock_movements       enable row level security;
alter table public.sales                 enable row level security;
alter table public.sale_costs            enable row level security;
alter table public.price_change_log      enable row level security;

-- profiles: read own (active) row; admin reads/updates all. Nobody can insert
-- (trigger does it) or change their own role.
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = auth.uid());
create policy "profiles: admin read all" on public.profiles
  for select to authenticated using (public.is_admin());
create policy "profiles: admin update" on public.profiles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- brands: staff read, admin write
create policy "brands: staff read" on public.brands
  for select to authenticated using (public.is_staff());
create policy "brands: admin write" on public.brands
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- products: salespeople see active products; admin sees and writes everything
create policy "products: staff read active" on public.products
  for select to authenticated using (public.is_staff() and is_active);
create policy "products: admin all" on public.products
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- product_confidential: ADMIN ONLY
create policy "confidential: admin only" on public.product_confidential
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- online_listings: staff read, admin write (Edge Function uses service role)
create policy "online_listings: staff read" on public.online_listings
  for select to authenticated using (public.is_staff());
create policy "online_listings: admin write" on public.online_listings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- stock_movements: admin only (writes go through adjust_stock / record_sale)
create policy "stock_movements: admin read" on public.stock_movements
  for select to authenticated using (public.is_admin());

-- sales: salespeople read their own; admin reads all. Inserts only via record_sale.
create policy "sales: read own" on public.sales
  for select to authenticated using (salesperson_id = auth.uid() and public.is_staff());
create policy "sales: admin read" on public.sales
  for select to authenticated using (public.is_admin());
create policy "sale_costs: admin read" on public.sale_costs
  for select to authenticated using (public.is_admin());

-- price_change_log: admin only
create policy "price_change_log: admin read" on public.price_change_log
  for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Grants: defence in depth on top of RLS.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon, public;

grant select on public.profiles, public.brands, public.products, public.online_listings to authenticated;
grant update (full_name, role, is_active) on public.profiles to authenticated;
grant insert, update, delete on public.brands, public.products, public.online_listings to authenticated;
grant select, insert, update, delete on public.product_confidential to authenticated;
grant select on public.stock_movements, public.price_change_log, public.sales, public.sale_costs to authenticated;
grant select on public.product_admin_view, public.sales_admin_view to authenticated;

grant execute on function public.is_admin(), public.is_staff(), public.current_role_name() to authenticated;
grant execute on function public.adjust_stock(uuid, integer, public.stock_movement_reason, text) to authenticated;
grant execute on function public.record_sale(uuid, numeric, integer) to authenticated;
