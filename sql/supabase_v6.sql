-- =====================================================================
-- Stride v16 · supabase_v6.sql
-- Run once in Supabase › SQL Editor. Safe to re-run.
-- Fixes: streak showing 0 while "locked in", streak written from the
-- browser (now one server call), and subjects with no questions.
-- =====================================================================

-- 1) A streak of 0 can never also be "done today".
create or replace function public.streak_clear_zero()
returns trigger language plpgsql as $$
begin
  if coalesce(new.streak_count, 0) = 0 then new.last_login_date := null; end if;
  return new;
end $$;

drop trigger if exists trg_streak_clear_zero on public.profiles;
create trigger trg_streak_clear_zero
  before insert or update on public.profiles
  for each row execute function public.streak_clear_zero();

-- 2) Admin "set stats" keeps streak and day in step (0 clears the day).
drop function if exists public.admin_set_profile(uuid, int, text, text);
create function public.admin_set_profile(p_user uuid, p_streak int, p_name text, p_course text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(public.is_admin(), false) then raise exception 'admins only'; end if;
  update public.profiles set
    streak_count    = coalesce(p_streak, streak_count),
    last_login_date = case
      when coalesce(p_streak, streak_count, 0) > 0 then (now() at time zone 'Africa/Lagos')::date
      else null end,
    name   = coalesce(p_name, name),
    course = coalesce(p_course, course)
  where id = p_user;
end $$;

-- 3) One server call records today's streak (Lagos calendar day, idempotent).
create or replace function public.record_streak()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid   uuid := auth.uid();
  today date := (now() at time zone 'Africa/Lagos')::date;
  p     record;
  n     int;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select streak_count, last_login_date into p from public.profiles where id = uid for update;
  if not found then return jsonb_build_object('n', 0, 'isNew', false); end if;

  if p.last_login_date = today and coalesce(p.streak_count, 0) > 0 then
    return jsonb_build_object('n', p.streak_count, 'isNew', false, 'last_login_date', today);
  end if;

  n := case when p.last_login_date = today - 1 then coalesce(p.streak_count, 0) + 1 else 1 end;
  n := greatest(n, 1);
  update public.profiles set streak_count = n, last_login_date = today where id = uid;
  return jsonb_build_object('n', n, 'isNew', true, 'last_login_date', today);
end $$;
grant execute on function public.record_streak() to authenticated;

-- 4) Repair rows already broken: "locked in today" with a 0 streak.
update public.profiles set streak_count = 1
 where last_login_date = (now() at time zone 'Africa/Lagos')::date
   and coalesce(streak_count, 0) = 0;
update public.profiles set last_login_date = null
 where coalesce(streak_count, 0) = 0 and last_login_date is not null;

-- 5) Only subjects that really have questions can be picked by students.
create or replace function public.subjects_with_questions()
returns table (subject text, n bigint)
language sql stable security definer set search_path = public as $$
  select q.subject, count(*)
    from public.questions q
   where q.subject is not null and btrim(q.subject) <> ''
     and q.question is not null and btrim(q.question) <> ''
   group by q.subject
   order by q.subject;
$$;
grant execute on function public.subjects_with_questions() to anon, authenticated;
