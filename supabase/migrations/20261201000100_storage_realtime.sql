-- Product images bucket. Images are not confidential, so the bucket is public
-- for reads (fast CDN delivery); only the admin can upload/replace/delete.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

create policy "product-images: admin insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'product-images' and public.is_admin());
create policy "product-images: admin update" on storage.objects
  for update to authenticated using (bucket_id = 'product-images' and public.is_admin());
create policy "product-images: admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'product-images' and public.is_admin());

-- Realtime: salesperson screens update immediately when the owner changes
-- prices, ratings or stock. Realtime respects RLS, so product_confidential is
-- deliberately NOT published.
alter publication supabase_realtime add table public.products, public.online_listings;
