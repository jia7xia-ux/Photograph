-- Customer name and WhatsApp are optional: the admin can enter a booking
-- with just the date, time and shoot details (notes can say who it is).

alter table public.bookings alter column customer_name drop not null;
alter table public.bookings alter column whatsapp drop not null;

alter table public.bookings drop constraint if exists bookings_customer_name_check;
alter table public.bookings drop constraint if exists bookings_whatsapp_check;
alter table public.bookings add constraint bookings_customer_name_check
  check (customer_name is null or char_length(btrim(customer_name)) between 1 and 80);
alter table public.bookings add constraint bookings_whatsapp_check
  check (whatsapp is null or whatsapp ~ '^\+?[0-9]{8,15}$');

-- Same function as before; empty name / WhatsApp are stored as null.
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
        v_number, nullif(btrim(coalesce(p_customer_name, '')), ''), nullif(btrim(coalesce(p_whatsapp, '')), ''), p_booking_date, p_time_slot, p_duration,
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
