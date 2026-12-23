-- Stride v10: profiles uses plan_expires_at + role (not premium_expires_at/is_admin).
-- Fixes console plan changes and my_access premium/lifetime reading.
create or replace function public.my_access()
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.profiles%rowtype; trial_end timestamptz; prem boolean; pd text := public._setting('premium_days','lifetime');
begin
  if me is null then return jsonb_build_object('signed_in', false); end if;
  select * into p from public.profiles where id = me;
  if not found then return jsonb_build_object('signed_in', true, 'has_profile', false); end if;
  trial_end := p.created_at + make_interval(days => public._setting('trial_days','7')::int);
  prem := (p.plan = 'premium' and (p.plan_expires_at is null or p.plan_expires_at > now()));
  return jsonb_build_object('signed_in', true, 'has_profile', true,
    'is_admin', (p.role = 'admin' or coalesce(p.is_super,false)), 'plan', p.plan,
    'premium', prem, 'lifetime', prem and p.plan_expires_at is null,
    'premium_until', case when prem then p.plan_expires_at end,
    'trial_until', trial_end, 'trial_ends_at', trial_end, 'in_trial', now() < trial_end,
    'has_access', (p.role = 'admin' or coalesce(p.is_super,false)) or prem or now() < trial_end,
    'price', public._setting('price','1500')::int,
    'premium_days', case when pd = 'lifetime' or (pd ~ '^[0-9]+$' and pd::bigint > 3650) then 'lifetime' else pd end,
    'trial_days', public._setting('trial_days','7')::int);
end $$;
grant execute on function public.my_access() to authenticated;

drop function if exists public.admin_review_payment(uuid, boolean, text);
drop function if exists public.admin_review_payment(uuid, boolean);
create function public.admin_review_payment(pid uuid, approve boolean, why text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); pay public.payments%rowtype; pd text := public._setting('premium_days','lifetime');
begin
  if not public.is_admin() then return jsonb_build_object('ok', false, 'error', 'not_admin'); end if;
  select * into pay from public.payments where id = pid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if pay.status <> 'pending' then return jsonb_build_object('ok', false, 'error', 'already_reviewed', 'status', pay.status); end if;
  update public.payments set status = case when approve then 'approved' else 'rejected' end,
    reviewed_by = me, reviewed_at = now() where id = pid;
  if approve then
    update public.profiles set plan = 'premium',
      plan_expires_at = case
        when pd = 'lifetime' or (pd ~ '^[0-9]+$' and pd::bigint > 3650) then null
        when plan = 'premium' and plan_expires_at is null then null
        else greatest(now(), coalesce(case when plan = 'premium' then plan_expires_at end, now())) + make_interval(days => pd::int)
      end
    where id = pay.user_id;
  end if;
  return jsonb_build_object('ok', true, 'status', case when approve then 'approved' else 'rejected' end);
end $$;
grant execute on function public.admin_review_payment(uuid, boolean, text) to authenticated;

create or replace function public.admin_set_plan(target uuid, new_plan text, expires timestamptz default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require_admin();
  if new_plan not in ('free','premium') then raise exception 'Invalid plan'; end if;
  update public.profiles set plan = new_plan,
    plan_expires_at = case when new_plan = 'premium' then expires else null end
  where id = target;
  if not found then raise exception 'This user has not finished setup yet'; end if;
end $$;
grant execute on function public.admin_set_plan(uuid, text, timestamptz) to authenticated;

select plan, plan_expires_at, role, is_super from public.profiles where role = 'admin' or is_super;
