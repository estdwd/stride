-- Stride v11: console/schema alignment. Safe to re-run.
alter table public.profiles add column if not exists role text default 'user';
alter table public.profiles add column if not exists status text default 'active';
alter table public.payments add column if not exists sender_name text;
alter table public.payments add column if not exists receipt_path text;
alter table public.challenges add column if not exists type text default 'weekly';
alter table public.challenges add column if not exists expires_at timestamptz;
alter table public.questions add column if not exists section text;
alter table public.questions add column if not exists image_url text;
update public.profiles set role='admin' where is_super and (role is null or role='user');

create or replace function public.admin_set_role(target uuid, new_role text)
returns void language plpgsql security definer set search_path=public as $$
begin perform public._require_admin();
  if new_role not in ('admin','user') then raise exception 'Invalid role'; end if;
  update public.profiles set role=new_role where id=target;
  if not found then raise exception 'User not found'; end if;
end $$;
grant execute on function public.admin_set_role(uuid,text) to authenticated;

create or replace function public.admin_set_profile(p_user uuid, p_streak int default null, p_name text default null, p_course text default null, p_school text default null, p_target int default null, p_hours text default null, p_subjects text default null)
returns void language plpgsql security definer set search_path=public as $$
begin perform public._require_admin();
  update public.profiles set
    streak_count=coalesce(p_streak,streak_count), name=coalesce(nullif(p_name,''),name),
    course=coalesce(nullif(p_course,''),course), school=coalesce(p_school,school),
    target_score=coalesce(p_target,target_score), study_hours=coalesce(p_hours,study_hours),
    subjects=coalesce(p_subjects,subjects)
  where id=p_user;
  if not found then raise exception 'User not found'; end if;
end $$;
grant execute on function public.admin_set_profile(uuid,int,text,text,text,int,text,text) to authenticated;

create or replace function public.admin_delete_user(target uuid)
returns void language plpgsql security definer set search_path=public as $$
begin perform public._require_admin();
  delete from public.tests where user_id=target;
  delete from public.payments where user_id=target;
  delete from public.user_challenges where user_id=target;
  delete from public.profiles where id=target;
  delete from auth.users where id=target;
end $$;
grant execute on function public.admin_delete_user(uuid) to authenticated;

create or replace function public.admin_cleanup()
returns void language plpgsql security definer set search_path=public as $$
begin perform public._require_admin();
  delete from public.announcements where expires_at is not null and expires_at < now() - interval '30 days';
  delete from public.daily_notes where expires_at is not null and expires_at < now() - interval '30 days';
end $$;
grant execute on function public.admin_cleanup() to authenticated;

create or replace function public.admin_activity(p_tz text default 'Africa/Lagos', p_days int default 62, p_with_seen boolean default true)
returns jsonb language plpgsql security definer set search_path=public as $$
declare out jsonb;
begin perform public._require_admin();
  select jsonb_build_object(
    'online', (select count(*) from public.profiles where last_seen > now() - interval '5 minutes'),
    'today', (select count(*) from public.profiles where last_seen::date = current_date),
    'seen', coalesce((select jsonb_agg(jsonb_build_object('id',id,'t',last_seen)) from public.profiles where last_seen is not null),'[]'::jsonb),
    'days', coalesce((select jsonb_agg(jsonb_build_object('d',d,'tests',n,'qs',q)) from (
      select date::date d, count(*) n, coalesce(sum(total),0) q from public.tests
      where date > now() - make_interval(days=>p_days) group by date::date) s),'[]'::jsonb)
  ) into out;
  return out;
end $$;
grant execute on function public.admin_activity(text,int,boolean) to authenticated;

create or replace function public.daily_plan()
returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce((select value::jsonb from public.app_settings where key='daily_plan'),'[]'::jsonb);
$$;
grant execute on function public.daily_plan() to authenticated;
create or replace function public.daily_plan_for(p_course text)
returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce((select value::jsonb from public.app_settings where key='daily_plan_'||p_course),
                  (select value::jsonb from public.app_settings where key='daily_plan'),'[]'::jsonb);
$$;
grant execute on function public.daily_plan_for(text) to authenticated;

create or replace function public.leaderboard_v2(p_days int default 0, p_subject text default null, p_course text default null)
returns table(id uuid, name text, course text, tests_count bigint, avg_pct numeric, points bigint)
language sql stable security definer set search_path=public as $$
  select p.id, p.name, p.course, count(t.id), round(avg(case when t.total>0 then t.score*100.0/t.total end),1),
         coalesce(sum(t.score),0)
  from public.profiles p left join public.tests t on t.user_id=p.id
    and (p_days=0 or t.date > now() - make_interval(days=>p_days))
    and (p_subject is null or t.subject=p_subject)
  where (p_course is null or lower(p.course) like '%'||p_course||'%')
  group by p.id,p.name,p.course order by coalesce(sum(t.score),0) desc limit 100;
$$;
grant execute on function public.leaderboard_v2(int,text,text) to authenticated;

drop function if exists public.admin_list_payments();
create or replace function public.admin_list_payments(flt text default 'all')
returns jsonb language plpgsql security definer set search_path=public as $$
declare out jsonb;
begin perform public._require_admin();
  select coalesce(jsonb_agg(row_to_json(x) order by x.created_at desc),'[]'::jsonb) into out from (
    select pay.*, pr.name, pr.plan, pr.plan_expires_at,
      (pr.plan='premium' and (pr.plan_expires_at is null or pr.plan_expires_at>now())) as premium_now
    from public.payments pay left join public.profiles pr on pr.id=pay.user_id
    where flt='all' or pay.status=flt) x;
  return out;
end $$;
grant execute on function public.admin_list_payments(text) to authenticated;
select 'v11 ok' as result;
