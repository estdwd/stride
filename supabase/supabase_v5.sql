-- Stride v5: AI tutor quota (premium users, 15 messages a day).
-- Run once in the Supabase SQL editor. Safe to re-run.
-- The quota is enforced here, on the server. The app cannot raise its own count.

create table if not exists public.ai_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  used int not null default 0,
  primary key (user_id, day)
);
alter table public.ai_daily enable row level security;   -- no policies: only the functions below touch it

-- Takes one message from today's quota. Returns { ok, used, remaining }.
create or replace function public.ai_take_quota(p_limit int default 15)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_day date := (now() at time zone 'Africa/Lagos')::date;
  v_used int;
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  insert into public.ai_daily (user_id, day, used) values (v_uid, v_day, 0) on conflict do nothing;
  update public.ai_daily set used = used + 1
   where user_id = v_uid and day = v_day and used < p_limit
   returning used into v_used;
  if v_used is null then
    select used into v_used from public.ai_daily where user_id = v_uid and day = v_day;
    return json_build_object('ok', false, 'used', v_used, 'remaining', 0);
  end if;
  return json_build_object('ok', true, 'used', v_used, 'remaining', p_limit - v_used);
end $$;

-- Gives a message back when the AI service fails, so a failed reply is not counted.
create or replace function public.ai_refund_quota()
returns void language sql security definer set search_path = public as $$
  update public.ai_daily set used = greatest(used - 1, 0)
   where user_id = auth.uid() and day = (now() at time zone 'Africa/Lagos')::date;
$$;

-- How many messages are used today (for showing the counter).
create or replace function public.ai_status()
returns json language sql security definer set search_path = public as $$
  select json_build_object(
    'used', coalesce((select used from public.ai_daily
                      where user_id = auth.uid() and day = (now() at time zone 'Africa/Lagos')::date), 0),
    'limit', 15);
$$;

revoke all on function public.ai_take_quota(int) from public, anon;
revoke all on function public.ai_refund_quota() from public, anon;
revoke all on function public.ai_status() from public, anon;
grant execute on function public.ai_take_quota(int) to authenticated;
grant execute on function public.ai_refund_quota() to authenticated;
grant execute on function public.ai_status() to authenticated;
