-- Row level security and grants.
-- Visitors (anon) can read: published photos (public columns only), categories,
-- slot definitions, current prices, active props, public site settings and the
-- calendar through get_public_availability(). Nothing about other customers.
-- Admins are authenticated users listed in admin_profiles.

alter table public.admin_profiles   enable row level security;
alter table public.slot_definitions enable row level security;
alter table public.photo_categories enable row level security;
alter table public.pricing_config   enable row level security;
alter table public.props            enable row level security;
alter table public.photos           enable row level security;
alter table public.availability     enable row level security;
alter table public.bookings         enable row level security;
alter table public.site_settings    enable row level security;
alter table public.booking_events   enable row level security;

-- Start from nothing, then grant what each role needs.
revoke all on all tables in schema public from anon, authenticated;

-- Public read
grant select on public.slot_definitions, public.photo_categories, public.pricing_config,
  public.props, public.site_settings to anon, authenticated;
grant select (id, title, category, display_path, thumbnail_path, width, height,
  is_published, display_order, created_at) on public.photos to anon;
grant select on public.photos to authenticated;

-- Admin writes (each still gated by an is_admin() policy below)
grant insert, update, delete on public.photo_categories, public.props, public.photos to authenticated;
grant insert, update on public.pricing_config, public.site_settings to authenticated;
grant update on public.slot_definitions to authenticated;
-- Bookings, events and availability: admins read directly,
-- and change them only through the security definer functions.
grant select on public.bookings, public.booking_events,
  public.availability, public.admin_profiles to authenticated;

-- admin_profiles
create policy admin_profiles_self_read on public.admin_profiles
  for select to authenticated using (user_id = auth.uid());

-- slot_definitions
create policy slot_definitions_read on public.slot_definitions for select using (true);
create policy slot_definitions_admin_update on public.slot_definitions
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- photo_categories
create policy photo_categories_read on public.photo_categories for select using (true);
create policy photo_categories_admin_insert on public.photo_categories
  for insert to authenticated with check (public.is_admin());
create policy photo_categories_admin_update on public.photo_categories
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy photo_categories_admin_delete on public.photo_categories
  for delete to authenticated using (public.is_admin());

-- pricing_config
create policy pricing_config_read on public.pricing_config for select using (true);
create policy pricing_config_admin_insert on public.pricing_config
  for insert to authenticated with check (public.is_admin());
create policy pricing_config_admin_update on public.pricing_config
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- props: inactive props are hidden from visitors
create policy props_read on public.props for select using (is_active or public.is_admin());
create policy props_admin_insert on public.props
  for insert to authenticated with check (public.is_admin());
create policy props_admin_update on public.props
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy props_admin_delete on public.props
  for delete to authenticated using (public.is_admin());

-- photos: unpublished photos are hidden from visitors
create policy photos_read on public.photos for select using (is_published or public.is_admin());
create policy photos_admin_insert on public.photos
  for insert to authenticated with check (public.is_admin());
create policy photos_admin_update on public.photos
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy photos_admin_delete on public.photos
  for delete to authenticated using (public.is_admin());

-- site_settings
create policy site_settings_read on public.site_settings for select using (true);
create policy site_settings_admin_insert on public.site_settings
  for insert to authenticated with check (public.is_admin());
create policy site_settings_admin_update on public.site_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Admin-only reads
create policy availability_admin_read on public.availability
  for select to authenticated using (public.is_admin());
create policy bookings_admin_read on public.bookings
  for select to authenticated using (public.is_admin());
create policy booking_events_admin_read on public.booking_events
  for select to authenticated using (public.is_admin());

-- Functions: nobody gets execute unless listed here.
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.sg_today() to anon, authenticated;
grant execute on function public.sg_now_time() to anon, authenticated;
grant execute on function public.get_public_availability(date, date) to anon, authenticated;

grant execute on function public.admin_create_booking(text, text, date, time, numeric, integer, text,
  jsonb, jsonb, numeric, numeric, numeric, text) to authenticated;
grant execute on function public.complete_booking(uuid, numeric, text) to authenticated;
grant execute on function public.update_actual_amount(uuid, numeric, text) to authenticated;
grant execute on function public.cancel_booking(uuid, text) to authenticated;
grant execute on function public.set_slot_availability(date, time, boolean, text) to authenticated;

-- New functions created later should not be callable by default.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
