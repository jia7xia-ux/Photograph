-- Make an existing Supabase Auth user an admin.
-- 1. Supabase dashboard > Authentication > Users > Add user (email + password).
-- 2. Replace the email below and run this in the SQL editor.
insert into public.admin_profiles (user_id, display_name)
select id, 'DUDU7'
from auth.users
where email = 'you@example.com'
on conflict (user_id) do nothing;
