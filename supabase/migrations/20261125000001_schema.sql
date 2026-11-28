-- DUDU7 core schema
-- All money is numeric(10,2) in SGD. All dates and slots are Asia/Singapore local.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.sg_today()
returns date
language sql
stable
set search_path = public
as $$ select (now() at time zone 'Asia/Singapore')::date $$;

create or replace function public.sg_now_time()
returns time
language sql
stable
set search_path = public
as $$ select (now() at time zone 'Asia/Singapore')::time $$;

-- ---------------------------------------------------------------------------
-- Auxiliary tables
-- ---------------------------------------------------------------------------

-- Who may use /admin. Rows are added by hand (see scripts/make-admin.sql).
create table public.admin_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

-- The fixed daily slots (10:30, 14:00, 16:00 by default).
create table public.slot_definitions (
  slot time primary key,
  display_order integer not null default 0,
  is_active boolean not null default true
);

-- Gallery categories, managed in /admin/photos.
create table public.photo_categories (
  slug text primary key check (slug ~ '^[a-z0-9-]{1,40}$'),
  label text not null check (char_length(label) between 1 and 60),
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 1. pricing_config
-- ---------------------------------------------------------------------------
create table public.pricing_config (
  id uuid primary key default gen_random_uuid(),
  config_key text not null unique check (config_key in (
    'base_hourly_rate',
    'minimum_duration',
    'maximum_duration',
    'duration_step',
    'people_surcharge_1',
    'people_surcharge_2',
    'people_surcharge_3',
    'people_surcharge_4',
    'indoor_surcharge',
    'outdoor_surcharge',
    'deposit_amount'
  )),
  config_value numeric(10, 2) not null check (config_value >= 0),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

create or replace function public.touch_audit_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end;
$$;

create trigger pricing_config_touch_audit before update on public.pricing_config
for each row execute function public.touch_audit_columns();

-- ---------------------------------------------------------------------------
-- 2. props
-- ---------------------------------------------------------------------------
create table public.props (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,40}$'),
  name text not null check (char_length(name) between 1 and 60),
  -- Chinese label shown in the price list (falls back to name)
  name_zh text check (char_length(name_zh) <= 60),
  price numeric(10, 2) not null check (price >= 0),
  -- WebP in the dudu7-public bucket, shown on the calculator card
  image_path text,
  is_active boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger props_updated_at before update on public.props
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. photos
-- ---------------------------------------------------------------------------
create table public.photos (
  id uuid primary key default gen_random_uuid(),
  title text not null default '' check (char_length(title) <= 120),
  category text not null references public.photo_categories (slug) on update cascade on delete restrict,
  original_path text not null,
  display_path text not null,
  thumbnail_path text not null,
  width integer check (width > 0),
  height integer check (height > 0),
  is_published boolean not null default false,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index photos_public_order on public.photos (is_published, display_order, created_at desc);

create trigger photos_updated_at before update on public.photos
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. availability (overrides; no row = open)
-- ---------------------------------------------------------------------------
create table public.availability (
  id uuid primary key default gen_random_uuid(),
  booking_date date not null,
  time_slot time not null references public.slot_definitions (slot) on update cascade,
  is_open boolean not null default true,
  admin_note text check (char_length(admin_note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (booking_date, time_slot)
);

create trigger availability_updated_at before update on public.availability
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. bookings
-- A booking is entered by the admin once the customer has paid the deposit
-- (agreed on WhatsApp), so it starts as confirmed and holds its slot.
-- After the shoot the admin records the amount actually charged.
-- ---------------------------------------------------------------------------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_number text not null unique,
  customer_name text not null check (char_length(btrim(customer_name)) between 1 and 80),
  whatsapp text not null check (whatsapp ~ '^\+?[0-9]{8,15}$'),
  booking_date date not null,
  time_slot time not null references public.slot_definitions (slot) on update cascade,
  duration numeric(4, 1) not null check (duration > 0 and duration <= 12),
  people_count integer not null check (people_count between 1 and 4),
  environment text not null check (environment in ('indoor', 'outdoor')),
  props_snapshot jsonb not null default '[]'::jsonb check (jsonb_typeof(props_snapshot) = 'array'),
  price_snapshot jsonb not null check (jsonb_typeof(price_snapshot) = 'object'),
  -- Estimate from the calculator at booking time
  total_price numeric(10, 2) not null check (total_price >= 0),
  deposit_amount numeric(10, 2) not null check (deposit_amount >= 0),
  balance_amount numeric(10, 2) not null check (balance_amount >= 0),
  -- What was actually charged, entered after the shoot
  actual_amount numeric(10, 2) check (actual_amount >= 0),
  completed_at timestamptz,
  status text not null default 'confirmed' check (status in ('confirmed', 'completed', 'cancelled')),
  customer_notes text check (char_length(customer_notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (total_price = deposit_amount + balance_amount),
  check (status <> 'completed' or (actual_amount is not null and completed_at is not null))
);

-- Final concurrency guard: one active booking per date + slot.
-- Cancelled bookings release the slot.
create unique index bookings_one_active_per_slot
  on public.bookings (booking_date, time_slot)
  where status in ('confirmed', 'completed');

create index bookings_status_idx on public.bookings (status);
create index bookings_date_idx on public.bookings (booking_date, time_slot);

create trigger bookings_updated_at before update on public.bookings
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 6. site_settings
-- ---------------------------------------------------------------------------
create table public.site_settings (
  key text primary key check (key in (
    'whatsapp_number',
    'xiaohongshu_id',
    'equipment_description',
    'booking_rules',
    'ntu_benefit',
    'nus_benefit',
    'props_description',
    'about_content',
    'contact_information'
  )),
  value jsonb not null check (jsonb_typeof(value) = 'string' and char_length(value #>> '{}') <= 5000),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

create trigger site_settings_touch before update on public.site_settings
for each row execute function public.touch_audit_columns();

-- ---------------------------------------------------------------------------
-- 7. booking_events (audit log, append only)
-- ---------------------------------------------------------------------------
create table public.booking_events (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete restrict,
  admin_id uuid references auth.users (id) on delete set null,
  action text not null check (action in (
    'booking_created',
    'booking_completed',
    'booking_cancelled',
    'amount_updated'
  )),
  old_value jsonb,
  new_value jsonb,
  -- clock_timestamp, not now(): several events written in one transaction
  -- must still sort in the order they happened.
  created_at timestamptz not null default clock_timestamp()
);

create index booking_events_booking_idx on public.booking_events (booking_id, created_at);

-- ---------------------------------------------------------------------------
-- Admin check (used by RLS and RPCs)
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_profiles where user_id = auth.uid());
$$;
