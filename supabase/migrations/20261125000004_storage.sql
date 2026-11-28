-- Storage buckets for photos.
-- dudu7-originals: private, admin only. Original uploads are kept here.
-- dudu7-public: public read. Only resized WebP display and thumbnail files.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('dudu7-originals', 'dudu7-originals', false, 52428800,
    array['image/jpeg', 'image/png', 'image/webp']),
  ('dudu7-public', 'dudu7-public', true, 10485760,
    array['image/webp'])
on conflict (id) do nothing;

create policy dudu7_originals_admin_select on storage.objects
  for select to authenticated using (bucket_id = 'dudu7-originals' and public.is_admin());
create policy dudu7_originals_admin_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'dudu7-originals' and public.is_admin());
create policy dudu7_originals_admin_update on storage.objects
  for update to authenticated using (bucket_id = 'dudu7-originals' and public.is_admin());
create policy dudu7_originals_admin_delete on storage.objects
  for delete to authenticated using (bucket_id = 'dudu7-originals' and public.is_admin());

create policy dudu7_public_admin_select on storage.objects
  for select to authenticated using (bucket_id = 'dudu7-public' and public.is_admin());
create policy dudu7_public_admin_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'dudu7-public' and public.is_admin());
create policy dudu7_public_admin_update on storage.objects
  for update to authenticated using (bucket_id = 'dudu7-public' and public.is_admin());
create policy dudu7_public_admin_delete on storage.objects
  for delete to authenticated using (bucket_id = 'dudu7-public' and public.is_admin());
