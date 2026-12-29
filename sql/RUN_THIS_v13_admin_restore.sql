-- =====================================================================
-- Stride v13: admin restore. Safe to re-run any number of times.
-- Run in Supabase > SQL Editor (do NOT run from the app).
--
-- Fixes: an admin whose profile row says role 'Admin' / 'ADMIN ' /
-- 'super_admin', or is_super = true, or a legacy is_admin = true, was
-- locked out because is_admin() only accepted role = 'admin' exactly.
-- This promotes every such row to role = 'admin' (+ is_super/is_admin
-- true, so every older check agrees) and makes is_admin() /
-- _require_admin() accept all of those forms from now on.
-- Live check (2026-12-29): profiles has 29 columns incl. is_admin,
-- is_dev, banned, pro_until — but NO email column. Admins exist
-- ('Admin', 'Owa Edison'), so an "Admins only" screen most likely means
-- a non-admin account is signed in, or the gate ignored is_admin/is_super.
-- This file also adds profiles.email and backfills it from auth.users.
-- =====================================================================

-- 1) Columns the gate reads (no-ops if present)
alter table public.profiles add column if not exists role text default 'user';
alter table public.profiles add column if not exists is_super boolean default false;
alter table public.profiles add column if not exists is_admin boolean default false;
alter table public.profiles add column if not exists status text default 'active';
alter table public.profiles add column if not exists email text;

-- Backfill email from auth.users by id (only where missing/blank).
update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id
  and u.email is not null
  and (p.email is null or trim(p.email) = '');

-- 2) A profile row for every auth user, so a fresh admin is never
--    "missing" (guarded: skipped quietly if profiles has other
--    required columns on this project).
do $$
begin
  insert into public.profiles (id)
  select u.id from auth.users u
  on conflict (id) do nothing;
exception when others then
  raise notice 'profile backfill skipped: %', sqlerrm;
end $$;

-- 3) Promote: is_super, legacy is_admin, or any admin-ish role
--    (role ilike 'admin', 'Admin', ' super_admin ', ...) -> role='admin'
update public.profiles
set role = 'admin',
    is_super = true,
    is_admin = true
where coalesce(is_super, false)
   or coalesce(is_admin, false)
   or trim(coalesce(role, '')) ilike 'admin'
   or trim(coalesce(role, '')) ilike '%super%admin%'
   or trim(coalesce(role, '')) ilike 'admin%';

-- Sync is_admin <-> role both ways, so every older check agrees:
--   role='admin'  where is_admin or is_super
--   is_admin=true where role='admin' or is_super
update public.profiles
set role = 'admin'
where (coalesce(is_admin, false) or coalesce(is_super, false))
  and coalesce(role, '') <> 'admin';

update public.profiles
set is_admin = true, is_super = true
where trim(coalesce(role, '')) ilike 'admin'
   or trim(coalesce(role, '')) ilike '%super%admin%'
   or coalesce(is_super, false);

-- 4) The gate itself: accept every admin form, forever.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and (coalesce(is_super, false)
           or coalesce(is_admin, false)
           or trim(coalesce(role, '')) ilike 'admin'
           or trim(coalesce(role, '')) ilike '%super%admin%'
           or trim(coalesce(role, '')) ilike 'admin%')
  );
$$;
grant execute on function public.is_admin() to authenticated;

create or replace function public._require_admin()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'admins only';
  end if;
end $$;
grant execute on function public._require_admin() to authenticated;

-- 5) Admin RLS policies (same set as v12; re-runnable, missing tables skipped)
do $$
declare tbl text;
begin
  foreach tbl in array array['profiles','tests','questions','daily_notes','announcements',
                             'challenges','payments','settings','app_settings']
  loop
    if to_regclass('public.' || tbl) is not null then
      execute format('alter table public.%I enable row level security', tbl);
      execute format('drop policy if exists stride_admin_all on public.%I', tbl);
      execute format(
        'create policy stride_admin_all on public.%I for all to authenticated '
        'using (public.is_admin()) with check (public.is_admin())', tbl);
    end if;
  end loop;
exception when others then
  raise notice 'admin policies partially skipped: %', sqlerrm;
end $$;

-- 6) Let PostgREST see the new/changed functions immediately.
notify pgrst, 'reload schema';

-- Check (optional, read-only): who is admin now?
-- select id, name, email, role, is_super, is_admin from public.profiles
-- where role = 'admin' or coalesce(is_super, false) or coalesce(is_admin, false);
