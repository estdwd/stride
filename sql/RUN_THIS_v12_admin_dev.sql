-- =====================================================================
-- Stride v12: admin console repair + dev tools. Safe to re-run.
-- Run in Supabase > SQL Editor. Maintains v6-v11 behaviour.
-- Schema: profiles.plan_expires_at/role/status, announcements.body/kind,
-- payments.sender_name/receipt_path/note, questions.image_url/section.
-- =====================================================================

-- 1) Columns the console writes (no-ops if present)
alter table public.profiles add column if not exists role text default 'user';
alter table public.profiles add column if not exists status text default 'active';
alter table public.profiles add column if not exists is_super boolean default false;
alter table public.profiles add column if not exists stride_points int default 0;
alter table public.profiles add column if not exists suspended_until timestamptz;
alter table public.profiles add column if not exists suspend_reason text;
alter table public.profiles add column if not exists last_seen timestamptz;
alter table public.payments add column if not exists sender_name text;
alter table public.payments add column if not exists receipt_path text;
alter table public.payments add column if not exists note text;
alter table public.announcements add column if not exists body text;
alter table public.announcements add column if not exists kind text default 'info';
alter table public.announcements add column if not exists notify boolean default false;
alter table public.announcements add column if not exists audience text default 'all';
alter table public.challenges add column if not exists type text default 'weekly';
alter table public.challenges add column if not exists expires_at timestamptz;
alter table public.questions add column if not exists section text;
alter table public.questions add column if not exists image_url text;
update public.profiles set role='admin' where is_super and (role is null or role='user');

-- 2) Admin gate (role='admin' OR is_super)
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path=public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and (role='admin' or coalesce(is_super,false)));
$$;
grant execute on function public.is_admin() to authenticated;

create or replace function public._require_admin()
returns void language plpgsql security definer set search_path=public as $$
begin
  if not coalesce(public.is_admin(), false) then raise exception 'admins only'; end if;
end $$;

-- 3) Edit any user: name/course/school/target/hours/streak/subjects/plan/points
drop function if exists public.admin_set_profile(uuid,int,text,text);
drop function if exists public.admin_set_profile(uuid,int,text,text,text,int,text,text);
create or replace function public.admin_set_profile(
  p_user uuid, p_streak int default null, p_name text default null, p_course text default null,
  p_school text default null, p_target int default null, p_hours text default null,
  p_subjects text default null, p_plan text default null, p_points int default null)
returns void language plpgsql security definer set search_path=public as $$
begin
  perform public._require_admin();
  if p_plan is not null and p_plan not in ('free','premium') then raise exception 'Invalid plan'; end if;
  -- create the profile row if setup was never finished, so editing always works
  insert into public.profiles (id) values (p_user) on conflict (id) do nothing;
  update public.profiles set
    streak_count = coalesce(p_streak, streak_count),
    last_login_date = case when coalesce(p_streak, streak_count, 0) > 0
                           then coalesce(last_login_date, (now() at time zone 'Africa/Lagos')::date) else null end,
    name = coalesce(nullif(p_name,''), name),
    course = coalesce(nullif(p_course,''), course),
    school = coalesce(p_school, school),
    target_score = coalesce(p_target, target_score),
    study_hours = coalesce(p_hours, study_hours),
    subjects = coalesce(p_subjects, subjects),
    plan = coalesce(p_plan, plan),
    plan_expires_at = case when p_plan='free' then null else plan_expires_at end,
    stride_points = coalesce(p_points, stride_points)
  where id = p_user;
  if not found then raise exception 'User not found'; end if;
end $$;
grant execute on function public.admin_set_profile(uuid,int,text,text,text,int,text,text,text,int) to authenticated;

create or replace function public.admin_set_points(target uuid, points int)
returns int language plpgsql security definer set search_path=public as $$
declare v int;
begin
  perform public._require_admin();
  insert into public.profiles (id) values (target) on conflict (id) do nothing;
  update public.profiles set stride_points = greatest(0, coalesce(points,0)) where id = target returning stride_points into v;
  return v;
end $$;
grant execute on function public.admin_set_points(uuid,int) to authenticated;

-- 4) Plan / role / suspend / reset / delete
create or replace function public.admin_set_plan(target uuid, new_plan text, expires timestamptz default null)
returns void language plpgsql security definer set search_path=public as $$
begin
  perform public._require_admin();
  if new_plan not in ('free','premium') then raise exception 'Invalid plan'; end if;
  insert into public.profiles (id) values (target) on conflict (id) do nothing;
  update public.profiles set plan = new_plan,
    plan_expires_at = case when new_plan='premium' then expires else null end
  where id = target;
end $$;
grant execute on function public.admin_set_plan(uuid,text,timestamptz) to authenticated;

create or replace function public.admin_set_role(target uuid, new_role text)
returns void language plpgsql security definer set search_path=public as $$
begin
  perform public._require_admin();
  if new_role not in ('admin','user') then raise exception 'Invalid role'; end if;
  insert into public.profiles (id) values (target) on conflict (id) do nothing;
  update public.profiles set role = new_role where id = target;
end $$;
grant execute on function public.admin_set_role(uuid,text) to authenticated;

create or replace function public.admin_suspend(target uuid, until_at timestamptz default null, why text default '')
returns void language plpgsql security definer set search_path=public as $$
begin
  perform public._require_admin();
  update public.profiles set status='suspended', suspended_until=until_at, suspend_reason=coalesce(why,'') where id=target;
  if not found then raise exception 'User not found'; end if;
end $$;
grant execute on function public.admin_suspend(uuid,timestamptz,text) to authenticated;

create or replace function public.admin_unsuspend(target uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  perform public._require_admin();
  update public.profiles set status='active', suspended_until=null, suspend_reason=null where id=target;
end $$;
grant execute on function public.admin_unsuspend(uuid) to authenticated;

create or replace function public.admin_reset_progress(target uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  perform public._require_admin();
  delete from public.tests where user_id = target;
  update public.profiles set streak_count=0, last_login_date=null where id=target;
end $$;
grant execute on function public.admin_reset_progress(uuid) to authenticated;

create or replace function public.admin_delete_user(target uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  perform public._require_admin();
  if target = auth.uid() then raise exception 'You cannot delete yourself'; end if;
  delete from public.tests where user_id=target;
  delete from public.payments where user_id=target;
  begin delete from public.user_challenges where user_id=target; exception when undefined_table then null; end;
  delete from public.profiles where id=target;
  delete from auth.users where id=target;
end $$;
grant execute on function public.admin_delete_user(uuid) to authenticated;

create or replace function public.admin_cleanup()
returns void language plpgsql security definer set search_path=public as $$
begin
  perform public._require_admin();
  delete from public.announcements where expires_at is not null and expires_at < now() - interval '30 days';
  begin delete from public.daily_notes where expires_at is not null and expires_at < now() - interval '30 days';
  exception when undefined_table then null; end;
end $$;
grant execute on function public.admin_cleanup() to authenticated;

-- 5) User list + stats for the console
create or replace function public.admin_list_users()
returns jsonb language plpgsql security definer set search_path=public as $$
declare out jsonb;
begin
  perform public._require_admin();
  select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) into out from (
    select u.id, coalesce(p.name, split_part(u.email,'@',1)) as name, u.email,
      p.course, p.school, p.target_score, p.study_hours, p.subjects,
      coalesce(p.role,'user') as role, coalesce(p.is_super,false) as is_super,
      coalesce(p.plan,'free') as plan, p.plan_expires_at,
      coalesce(p.status,'active') as status, p.suspended_until, p.suspend_reason,
      coalesce(p.streak_count,0) as streak_count, coalesce(p.stride_points,0) as stride_points,
      (p.id is not null) as has_profile,
      u.created_at, u.last_sign_in_at,
      (select count(*) from public.tests t where t.user_id=u.id) as tests_count,
      (select round(avg(case when t.total>0 then t.score*100.0/t.total end),1) from public.tests t where t.user_id=u.id) as avg_pct
    from auth.users u left join public.profiles p on p.id = u.id
  ) x;
  return out;
end $$;
grant execute on function public.admin_list_users() to authenticated;

create or replace function public.admin_stats()
returns jsonb language plpgsql security definer set search_path=public as $$
declare out jsonb;
begin
  perform public._require_admin();
  select jsonb_build_object(
    'total_users', (select count(*) from auth.users),
    'premium', (select count(*) from public.profiles where plan='premium' and (plan_expires_at is null or plan_expires_at>now())),
    'suspended', (select count(*) from public.profiles where status='suspended'),
    'admins', (select count(*) from public.profiles where role='admin' or is_super),
    'tests_total', (select count(*) from public.tests),
    'tests_7d', (select count(*) from public.tests where date > now() - interval '7 days'),
    'avg_score', (select coalesce(round(avg(case when total>0 then score*100.0/total end),1),0) from public.tests),
    'questions', (select count(*) from public.questions),
    'pending_payments', (select count(*) from public.payments where status='pending'),
    'revenue_30d', (select coalesce(sum(amount),0) from public.payments where status='approved' and created_at > now() - interval '30 days'),
    'revenue_total', (select coalesce(sum(amount),0) from public.payments where status='approved'),
    'courses', coalesce((select jsonb_agg(jsonb_build_object('k',course,'n',n) order by n desc) from (select coalesce(course,'Not set') course, count(*) n from public.profiles group by 1) s),'[]'::jsonb),
    'schools', coalesce((select jsonb_agg(jsonb_build_object('k',school,'n',n) order by n desc) from (select school, count(*) n from public.profiles where school is not null and school<>'' group by 1 order by n desc limit 8) s),'[]'::jsonb),
    'subjects', coalesce((select jsonb_agg(jsonb_build_object('k',subject,'n',n,'avg',avg) order by n desc) from (select subject, count(*) n, round(avg(case when total>0 then score*100.0/total end),1) avg from public.tests where subject is not null group by 1) s),'[]'::jsonb)
  ) into out;
  return out;
end $$;
grant execute on function public.admin_stats() to authenticated;

create or replace function public.admin_activity(p_tz text default 'Africa/Lagos', p_days int default 62, p_with_seen boolean default true)
returns jsonb language plpgsql security definer set search_path=public as $$
declare out jsonb;
begin
  perform public._require_admin();
  select jsonb_build_object(
    'active', jsonb_build_object(
      'online', (select count(*) from public.profiles where last_seen > now() - interval '5 minutes'),
      'today', (select count(*) from public.profiles where (last_seen at time zone p_tz)::date = (now() at time zone p_tz)::date),
      'week', (select count(*) from public.profiles where last_seen > now() - interval '7 days'),
      'month', (select count(*) from public.profiles where last_seen > now() - interval '30 days')),
    'seen', case when p_with_seen then coalesce((select jsonb_agg(jsonb_build_object('id',id,'t',last_seen)) from public.profiles where last_seen is not null),'[]'::jsonb) else '[]'::jsonb end,
    'days', coalesce((select jsonb_agg(jsonb_build_object('d',d,'tests',n,'qs',q,'pct',pct)) from (
      select (date at time zone p_tz)::date d, count(*) n, coalesce(sum(total),0) q,
             coalesce(sum(case when total>0 then score*100.0/total end),0) pct
      from public.tests where date > now() - make_interval(days=>p_days) group by 1) s),'[]'::jsonb)
  ) into out;
  return out;
end $$;
grant execute on function public.admin_activity(text,int,boolean) to authenticated;

-- 6) Payments (sender_name/receipt_path/note; lifetime = plan_expires_at null)
drop function if exists public.admin_list_payments();
create or replace function public.admin_list_payments(flt text default 'all')
returns jsonb language plpgsql security definer set search_path=public as $$
declare out jsonb;
begin
  perform public._require_admin();
  select coalesce(jsonb_agg(row_to_json(x) order by x.created_at desc),'[]'::jsonb) into out from (
    select pay.*, pr.name, pr.plan, pr.plan_expires_at,
      (pr.plan='premium' and (pr.plan_expires_at is null or pr.plan_expires_at>now())) as premium_now
    from public.payments pay left join public.profiles pr on pr.id=pay.user_id
    where flt='all' or pay.status=flt) x;
  return out;
end $$;
grant execute on function public.admin_list_payments(text) to authenticated;

drop function if exists public.admin_review_payment(uuid,boolean);
drop function if exists public.admin_review_payment(uuid,boolean,text);
create or replace function public.admin_review_payment(pid uuid, approve boolean, why text default '')
returns jsonb language plpgsql security definer set search_path=public as $$
declare pay record; days text;
begin
  if not coalesce(public.is_admin(),false) then return jsonb_build_object('ok',false,'error','not_admin'); end if;
  select * into pay from public.payments where id=pid for update;
  if not found then return jsonb_build_object('ok',false,'error','not_found'); end if;
  update public.payments set status = case when approve then 'approved' else 'rejected' end,
    note = coalesce(nullif(why,''), note), reviewed_at = now(), reviewed_by = auth.uid() where id=pid;
  if approve then
    select value into days from public.app_settings where key='premium_days';
    insert into public.profiles (id) values (pay.user_id) on conflict (id) do nothing;
    update public.profiles set plan='premium',
      plan_expires_at = case when days is null or lower(btrim(days,'" '))='lifetime' then null
                             else now() + make_interval(days => greatest(1, (regexp_replace(days,'[^0-9]','','g'))::int)) end
    where id=pay.user_id;
  end if;
  return jsonb_build_object('ok',true);
end $$;
grant execute on function public.admin_review_payment(uuid,boolean,text) to authenticated;

-- 7) Settings (app_settings key/value text)
create or replace function public.admin_set_settings(p_rows jsonb)
returns void language plpgsql security definer set search_path=public as $$
begin
  perform public._require_admin();
  insert into public.app_settings (key, value)
  select key, value from jsonb_each_text(p_rows)
  on conflict (key) do update set value = excluded.value;
end $$;
grant execute on function public.admin_set_settings(jsonb) to authenticated;

-- 8) RLS: admins manage console tables; students keep existing access.
--    (Permissive admin policies only; existing student policies untouched.)
do $$
declare tbl text;
begin
  foreach tbl in array array['announcements','challenges','daily_notes','questions','payments','app_settings','profiles','tests']
  loop
    if to_regclass('public.'||tbl) is not null then
      execute format('alter table public.%I enable row level security', tbl);
      execute format('drop policy if exists stride_admin_all on public.%I', tbl);
      execute format('create policy stride_admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', tbl);
    end if;
  end loop;
end $$;

select 'v12 ok' as result;
