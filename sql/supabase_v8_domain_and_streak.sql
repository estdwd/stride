-- =====================================================================
-- Stride v17.6.3 · supabase_v8_domain_and_streak.sql
-- Run once in Supabase > SQL Editor. Safe to re-run.
--
-- THE NEW DOMAIN IS NOT SQL. Login email links are controlled in the
-- dashboard, not the database:
--   Supabase > Authentication > URL Configuration
--     Site URL:      https://www.stridecbt.cv
--     Redirect URLs: https://www.stridecbt.cv/**
--                    https://stridecbt.cv/**
--   Supabase > Authentication > Providers > Email
--     "Confirm email" OFF (Stride is designed for instant sign-up).
--
-- What this file does in the database:
--   1. Re-asserts execute grants students/admins need (pricing, streak).
--   2. Sets the live price to the admin-panel value (1500) so the upgrade
--      screen and admin panel agree. Delete section 2 if you change price.
--   3. Backfills streak_count / last_login_date from real test history,
--      so a 0 streak with tests on record is repaired.
--   4. Ends with a check query: functions present + current settings.
-- =====================================================================

-- 1) Grants (idempotent)
grant execute on function public.pricing() to authenticated;
grant execute on function public.admin_set_settings(jsonb) to authenticated;
grant execute on function public.record_streak() to authenticated;
grant execute on function public.subjects_with_questions() to anon, authenticated;

-- 2) Live price = admin value
insert into public.app_settings (key, value) values ('price', '1500')
on conflict (key) do update set value = excluded.value;

-- 3) Streak backfill from tests (skipped quietly if columns differ)
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'tests' and column_name = 'user_id')
     and exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'tests' and column_name = 'date') then
    with days as (
      select distinct user_id,
             (date at time zone 'Africa/Lagos')::date as d
        from public.tests
       where user_id is not null and date is not null
    ),
    ranked as (
      select user_id, d,
             d - (row_number() over (partition by user_id order by d))::int as grp
        from days
    ),
    runs as (
      select user_id, max(d) as last_day, count(*)::int as run_len
        from ranked
       group by user_id, grp
    ),
    latest as (
      select distinct on (user_id) user_id, last_day, run_len
        from runs
       order by user_id, last_day desc
    )
    update public.profiles p
       set streak_count = case
             when l.last_day >= (now() at time zone 'Africa/Lagos')::date - 1
             then l.run_len else 0 end,
           last_login_date = case
             when l.last_day >= (now() at time zone 'Africa/Lagos')::date - 1
             then l.last_day else null end
      from latest l
     where p.id = l.user_id;
  end if;
exception when others then
  raise notice 'streak backfill skipped: %', sqlerrm;
end $$;

-- 4) Check: expect 4 function rows, then your live settings
select 'function' as kind, p.proname as name
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname in ('pricing', 'admin_set_settings', 'record_streak', 'subjects_with_questions')
union all
select 'setting', key || ' = ' || value::text
  from public.app_settings
 where key in ('price', 'premium_days', 'trial_days', 'bank_name', 'account_number', 'account_name')
order by 1, 2;
