-- DUDU7 business functions.
-- Bookings only change through these functions, so every change is checked,
-- atomic and written to booking_events.
--
-- Flow: the customer agrees a date on WhatsApp and pays the deposit ->
-- admin_create_booking (confirmed, slot locked) -> after the shoot,
-- complete_booking records the amount actually charged.

-- ---------------------------------------------------------------------------
-- Slot helpers
-- ---------------------------------------------------------------------------
create or replace function public.slot_is_open(p_date date, p_slot time)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    exists (select 1 from public.slot_definitions s where s.slot = p_slot and s.is_active)
    and (p_date > public.sg_today() or (p_date = public.sg_today() and p_slot > public.sg_now_time()))
    and not exists (
      select 1 from public.availability a
      where a.booking_date = p_date and a.time_slot = p_slot and not a.is_open
    );
$$;

create or replace function public.slot_is_taken(p_date date, p_slot time)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.bookings b
    where b.booking_date = p_date and b.time_slot = p_slot and b.status in ('confirmed', 'completed')
  );
$$;

-- Public calendar: status per date and slot. Exposes no customer data.
create or replace function public.get_public_availability(p_from date, p_to date)
returns table (slot_date date, slot_time time, slot_status text)
language sql
stable
security definer
set search_path = public
as $$
  select
    d::date,
    s.slot,
    case
      -- Customers book at least one day ahead, so today counts as past.
      when d::date <= public.sg_today() then 'past'
      when public.slot_is_taken(d::date, s.slot) then 'booked'
      when exists (
        select 1 from public.availability a
        where a.booking_date = d::date and a.time_slot = s.slot and not a.is_open
      ) then 'closed'
      else 'available'
    end
  from generate_series(p_from, least(p_to, p_from + 62), interval '1 day') as d
  cross join public.slot_definitions s
  where s.is_active
  order by 1, 2;
$$;

-- ---------------------------------------------------------------------------
-- Admin: enter a booking (deposit received) -> confirmed, slot locked
-- The server validates input and recalculates the estimate before calling this.
-- ---------------------------------------------------------------------------
create or replace function public.admin_create_booking(
  p_customer_name text,
  p_whatsapp text,
  p_booking_date date,
  p_time_slot time,
  p_duration numeric,
  p_people_count integer,
  p_environment text,
  p_props_snapshot jsonb,
  p_price_snapshot jsonb,
  p_total_price numeric,
  p_deposit_amount numeric,
  p_balance_amount numeric,
  p_customer_notes text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.bookings;
  v_number text;
  v_tries integer := 0;
begin
  if not public.is_admin() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if not public.slot_is_open(p_booking_date, p_time_slot) then
    raise exception 'slot_unavailable';
  end if;

  loop
    v_tries := v_tries + 1;
    v_number := 'D7-' || to_char(p_booking_date, 'YYMMDD') || '-'
      || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5));
    begin
      insert into public.bookings (
        booking_number, customer_name, whatsapp, booking_date, time_slot, duration,
        people_count, environment, props_snapshot, price_snapshot, total_price,
        deposit_amount, balance_amount, status, customer_notes
      ) values (
        v_number, btrim(p_customer_name), p_whatsapp, p_booking_date, p_time_slot, p_duration,
        p_people_count, p_environment, coalesce(p_props_snapshot, '[]'::jsonb), p_price_snapshot,
        p_total_price, p_deposit_amount, p_balance_amount, 'confirmed',
        nullif(btrim(coalesce(p_customer_notes, '')), '')
      ) returning * into v;
      exit;
    exception when unique_violation then
      -- The slot was taken (possibly by a booking entered at the same moment),
      -- or, very rarely, the random booking number collided.
      if public.slot_is_taken(p_booking_date, p_time_slot) then
        raise exception 'slot_taken';
      end if;
      if v_tries >= 5 then
        raise;
      end if;
    end;
  end loop;

  insert into public.booking_events (booking_id, admin_id, action, new_value)
  values (v.id, auth.uid(), 'booking_created',
    jsonb_build_object('status', 'confirmed', 'estimate', v.total_price));

  return jsonb_build_object('id', v.id, 'booking_number', v.booking_number, 'status', v.status);
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin: after the shoot, record the amount actually charged
-- ---------------------------------------------------------------------------
create or replace function public.complete_booking(p_booking_id uuid, p_actual_amount numeric, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bookings;
begin
  if not public.is_admin() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if p_actual_amount is null or p_actual_amount < 0 or p_actual_amount > 100000 then
    raise exception 'invalid_amount';
  end if;

  select * into b from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'booking_not_found';
  end if;
  if b.status <> 'confirmed' then
    raise exception 'invalid_status';
  end if;
  if b.booking_date > public.sg_today() then
    raise exception 'shoot_not_finished';
  end if;

  update public.bookings
  set status = 'completed', actual_amount = round(p_actual_amount, 2), completed_at = now()
  where id = b.id;

  insert into public.booking_events (booking_id, admin_id, action, old_value, new_value)
  values (b.id, auth.uid(), 'booking_completed',
    jsonb_build_object('status', b.status),
    jsonb_strip_nulls(jsonb_build_object('status', 'completed', 'actual_amount', round(p_actual_amount, 2),
      'note', nullif(btrim(coalesce(p_note, '')), ''))));

  return jsonb_build_object('id', b.id, 'status', 'completed');
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin: correct the amount on a completed booking (kept in history)
-- ---------------------------------------------------------------------------
create or replace function public.update_actual_amount(p_booking_id uuid, p_actual_amount numeric, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bookings;
begin
  if not public.is_admin() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if p_actual_amount is null or p_actual_amount < 0 or p_actual_amount > 100000 then
    raise exception 'invalid_amount';
  end if;

  select * into b from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'booking_not_found';
  end if;
  if b.status <> 'completed' then
    raise exception 'invalid_status';
  end if;

  update public.bookings set actual_amount = round(p_actual_amount, 2) where id = b.id;

  insert into public.booking_events (booking_id, admin_id, action, old_value, new_value)
  values (b.id, auth.uid(), 'amount_updated',
    jsonb_build_object('actual_amount', b.actual_amount),
    jsonb_strip_nulls(jsonb_build_object('actual_amount', round(p_actual_amount, 2),
      'note', nullif(btrim(coalesce(p_note, '')), ''))));

  return jsonb_build_object('id', b.id, 'actual_amount', round(p_actual_amount, 2));
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin: cancel a confirmed booking (releases the slot; record kept)
-- ---------------------------------------------------------------------------
create or replace function public.cancel_booking(p_booking_id uuid, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bookings;
begin
  if not public.is_admin() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  select * into b from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'booking_not_found';
  end if;
  if b.status <> 'confirmed' then
    raise exception 'invalid_status';
  end if;

  update public.bookings set status = 'cancelled' where id = b.id;

  insert into public.booking_events (booking_id, admin_id, action, old_value, new_value)
  values (b.id, auth.uid(), 'booking_cancelled',
    jsonb_build_object('status', b.status),
    jsonb_strip_nulls(jsonb_build_object('status', 'cancelled', 'reason', nullif(btrim(coalesce(p_reason, '')), ''))));

  return jsonb_build_object('id', b.id, 'status', 'cancelled');
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin: open or close a slot
-- ---------------------------------------------------------------------------
create or replace function public.set_slot_availability(
  p_date date, p_slot time, p_is_open boolean, p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if p_date < public.sg_today() then
    raise exception 'date_in_past';
  end if;
  if not exists (select 1 from public.slot_definitions where slot = p_slot) then
    raise exception 'invalid_slot';
  end if;
  -- A slot held by a booking cannot be closed or reopened directly.
  if public.slot_is_taken(p_date, p_slot) then
    raise exception 'slot_has_confirmed_booking';
  end if;

  insert into public.availability (booking_date, time_slot, is_open, admin_note)
  values (p_date, p_slot, p_is_open, nullif(btrim(coalesce(p_note, '')), ''))
  on conflict (booking_date, time_slot)
  do update set is_open = excluded.is_open, admin_note = excluded.admin_note;

  return jsonb_build_object('date', p_date, 'slot', p_slot, 'is_open', p_is_open);
end;
$$;
