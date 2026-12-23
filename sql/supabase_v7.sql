-- =====================================================================
-- Stride v17 · supabase_v7.sql
-- Run once in Supabase › SQL Editor, AFTER supabase_v6.sql. Safe to re-run.
--
--  1. Price control: admin changes the price in the app (Admin › Payments or
--     Settings) and every student sees it on the upgrade screen.
--  2. The amount saved with a receipt is always the live price (set by the
--     server, so it cannot be edited from a browser).
--  3. Lighter database load: indexes for the queries the app runs most.
-- =====================================================================

-- 1) Starting values (only filled in when missing; never overwrites what you set)
insert into public.app_settings (key, value) values
  ('price',        '3500'),
  ('premium_days', '30'),
  ('trial_days',   '7'),
  ('bank_name',    'Moniepoint')
on conflict (key) do nothing;

-- 2) What students read. One small call; the app caches it for 5 minutes and
--    asks again fresh whenever the upgrade screen opens.
create or replace function public.pricing()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
    from public.app_settings
   where key in ('price', 'premium_days', 'trial_days', 'bank_name', 'account_number', 'account_name');
$$;
revoke all on function public.pricing() from public, anon;
grant execute on function public.pricing() to authenticated;

-- 3) What the admin console saves through. Admins only, and the server checks the numbers.
create or replace function public.admin_set_settings(p_rows jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare k text; v text;
begin
  if not coalesce(public.is_admin(), false) then raise exception 'admins only'; end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'object' then raise exception 'nothing to save'; end if;

  for k, v in select e.key, btrim(coalesce(e.value #>> '{}', '')) from jsonb_each(p_rows) e loop
    if k not in ('price', 'premium_days', 'trial_days', 'bank_name', 'account_number', 'account_name') then
      raise exception 'unknown setting: %', k;
    end if;
    if k = 'price'        and (v !~ '^\d{1,9}$' or v::bigint < 1) then raise exception 'price must be a whole number of naira'; end if;
    if k = 'premium_days' and (v !~ '^\d{1,5}$' or v::int < 1)    then raise exception 'premium days must be 1 or more'; end if;
    if k = 'trial_days'   and (v !~ '^\d{1,3}$')                  then raise exception 'trial days must be 0 or more'; end if;
    if k = 'account_number' and v !~ '^\d{6,12}$'                 then raise exception 'check the account number'; end if;
    if k = 'bank_name'    and v = ''                              then raise exception 'add the bank name'; end if;

    insert into public.app_settings (key, value) values (k, v)
    on conflict (key) do update set value = excluded.value;
  end loop;
end $$;
revoke all on function public.admin_set_settings(jsonb) from public, anon;
grant execute on function public.admin_set_settings(jsonb) to authenticated;

-- 4) A receipt always records the price in force when it was sent.
create or replace function public.payments_set_price()
returns trigger language plpgsql security definer set search_path = public as $$
declare p text;
begin
  select btrim(value::text, '"') into p from public.app_settings where key = 'price';
  if p ~ '^\d{1,9}$' and p::bigint > 0 then new.amount := p::bigint; end if;
  return new;
end $$;

drop trigger if exists trg_payments_set_price on public.payments;
create trigger trg_payments_set_price
  before insert on public.payments
  for each row execute function public.payments_set_price();

-- 5) Indexes for the queries the app runs all day. Each one is skipped quietly
--    if a column is named differently in your database.
do $$
begin
  begin create index if not exists tests_user_date_idx       on public.tests (user_id, date desc);          exception when others then null; end;
  begin create index if not exists payments_status_created   on public.payments (status, created_at desc); exception when others then null; end;
  begin create index if not exists payments_user_idx         on public.payments (user_id);                  exception when others then null; end;
  begin create unique index if not exists payments_one_pending on public.payments (user_id) where status = 'pending'; exception when others then null; end;
  begin create index if not exists profiles_last_login_idx   on public.profiles (last_login_date);         exception when others then null; end;
  begin create index if not exists questions_subject_idx     on public.questions (subject);                 exception when others then null; end;
  begin create index if not exists questions_subject_year    on public.questions (subject, year);           exception when others then null; end;
end $$;

-- 6) Keep the planner's numbers fresh after the indexes are added.
analyze public.tests;
analyze public.payments;
analyze public.questions;
