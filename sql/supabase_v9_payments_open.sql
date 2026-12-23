-- Stride v9: open payments on the student upgrade screen.
-- Fixes pricing() returning quoted/empty bank fields and admin_set_settings
-- rejecting premium_days values over 5 digits (e.g. lifetime-style values).
create or replace function public.pricing()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(key, btrim(value::text, '"')), '{}'::jsonb)
    from public.app_settings
   where key in ('price', 'premium_days', 'trial_days', 'bank_name', 'account_number', 'account_name')
     and btrim(value::text, '"') <> '';
$$;
revoke all on function public.pricing() from public, anon;
grant execute on function public.pricing() to authenticated;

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
    if k = 'premium_days' and v <> 'lifetime' and (v !~ '^\d{1,5}$' or v::int < 1) then raise exception 'premium days must be 1 or more, or lifetime'; end if;
    if k = 'trial_days'   and (v !~ '^\d{1,3}$')                  then raise exception 'trial days must be 0 or more'; end if;
    if k = 'account_number' and v !~ '^\d{6,12}$'                 then raise exception 'check the account number'; end if;
    if k = 'bank_name'    and v = ''                              then raise exception 'add the bank name'; end if;
    insert into public.app_settings (key, value) values (k, v)
    on conflict (key) do update set value = excluded.value;
  end loop;
end $$;
revoke all on function public.admin_set_settings(jsonb) from public, anon;
grant execute on function public.admin_set_settings(jsonb) to authenticated;

-- Lifetime premium: never ends (replaces the old huge-days value)
insert into public.app_settings (key, value) values ('premium_days', 'lifetime')
on conflict (key) do update set value = excluded.value;

select public.pricing() as pricing_now;

-- my_access: premium_days may be 'lifetime' (old 10000000000 overflowed ::int and broke access)
create or replace function public.my_access()
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.profiles%rowtype; trial_end timestamptz; prem boolean; pd text := public._setting('premium_days','lifetime');
begin
  if me is null then return jsonb_build_object('signed_in', false); end if;
  select * into p from public.profiles where id = me;
  if not found then return jsonb_build_object('signed_in', true, 'has_profile', false); end if;
  trial_end := p.created_at + make_interval(days => public._setting('trial_days','7')::int);
  prem := (p.plan = 'premium' and (p.premium_expires_at is null or p.premium_expires_at > now()));
  return jsonb_build_object('signed_in', true, 'has_profile', true, 'is_admin', p.is_admin, 'plan', p.plan,
    'premium', prem, 'lifetime', prem and p.premium_expires_at is null,
    'premium_until', case when prem then p.premium_expires_at end,
    'trial_until', trial_end, 'trial_ends_at', trial_end, 'in_trial', now() < trial_end,
    'has_access', p.is_admin or prem or now() < trial_end,
    'price', public._setting('price','1500')::int,
    'premium_days', case when pd = 'lifetime' or (pd ~ '^[0-9]+$' and pd::bigint > 3650) then 'lifetime' else pd end,
    'trial_days', public._setting('trial_days','7')::int);
end $$;
grant execute on function public.my_access() to authenticated;

-- admin_review_payment: app calls (pid, approve, why); lifetime = no expiry, never ends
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
      premium_expires_at = case
        when pd = 'lifetime' or (pd ~ '^[0-9]+$' and pd::bigint > 3650) then null
        when plan = 'premium' and premium_expires_at is null then null
        else greatest(now(), coalesce(case when plan = 'premium' then premium_expires_at end, now())) + make_interval(days => pd::int)
      end
    where id = pay.user_id;
  end if;
  return jsonb_build_object('ok', true, 'status', case when approve then 'approved' else 'rejected' end);
end $$;
grant execute on function public.admin_review_payment(uuid, boolean, text) to authenticated;
