-- FMM DrillSense: free plan with no trial, paid-feature entitlements, Paystack payment activation.
-- Idempotent. Platform administrators (public.platform_admins) are never limited.

alter table public.organizations add column if not exists paid_until timestamptz;

-- 1. Free plan is free forever: no trial clock, ever.
create or replace function public.tg_free_plan_no_trial() returns trigger language plpgsql as $$
begin
  if new.billing_plan_code = 'pilot' then new.billing_status := 'active'; new.trial_ends_at := null; end if;
  return new;
end $$;

create or replace trigger free_plan_no_trial before insert or update of billing_plan_code, billing_status on public.organizations for each row execute function public.tg_free_plan_no_trial();
update public.organizations set billing_status='active', trial_ends_at=null where billing_plan_code='pilot';
update public.organizations set billing_status='active', trial_ends_at=null where is_default;

-- 2. Write access: free and enterprise-comped plans never lapse; paid plans lapse 7 days after paid_until. Admins are unlimited.
create or replace function public.can_write_org(_org uuid) returns boolean language sql stable security definer set search_path = public as $$
  select public.is_platform_admin() or exists (
    select 1 from public.organization_members m join public.organizations o on o.id = m.organization_id
     where m.organization_id = _org and m.user_id = auth.uid() and m.role in ('owner','admin','engineer')
       and o.billing_status in ('active','past_due')
       and (o.billing_plan_code in ('pilot','enterprise') or o.paid_until is null or o.paid_until + interval '7 days' > now()))
$$;

-- 3. What each plan unlocks (enforced in the UI via org_entitlements and on the server by limits)
update public.billing_plans set features = '{"live_monitor":true,"alerts":true,"calculators":true}'::jsonb where code='pilot';
update public.billing_plans set features = '{"live_monitor":true,"alerts":true,"calculators":true,"ai_assistant":true,"export":true,"historical":true,"anomaly_triage":true,"decision_learning":true}'::jsonb where code='professional';
update public.billing_plans set features = '{"live_monitor":true,"alerts":true,"calculators":true,"ai_assistant":true,"export":true,"historical":true,"simulator":true,"api_access":true,"anomaly_triage":true,"decision_learning":true}'::jsonb where code='team';
update public.billing_plans set features = '{"live_monitor":true,"alerts":true,"calculators":true,"ai_assistant":true,"export":true,"historical":true,"simulator":true,"api_access":true,"sso":true,"audit_export":true,"anomaly_triage":true,"decision_learning":true}'::jsonb where code='enterprise';

create or replace function public.org_entitlements(_org uuid default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare o uuid := coalesce(_org, public.current_org_id()); r jsonb; adm boolean := public.is_platform_admin();
begin
  if o is null then return null; end if;
  if not (public.is_org_member(o) or adm) then raise exception 'forbidden' using errcode='42501'; end if;
  select jsonb_build_object(
    'organization_id', og.id, 'organization_name', og.name,
    'plan', bp.code, 'plan_name', bp.name, 'status', og.billing_status, 'trial_ends_at', null, 'paid_until', og.paid_until,
    'trial_days_left', null,
    'platform_admin', adm,
    'effective_status', case when og.billing_plan_code not in ('pilot','enterprise') and og.paid_until is not null and og.paid_until + interval '7 days' <= now() then 'payment_overdue' else og.billing_status end,
    'features', case when adm then (select features from billing_plans where code='enterprise') else coalesce(bp.features,'{}'::jsonb) end,
    'limits', case when adm then jsonb_build_object('seats', null, 'wells', null, 'retention_days', null)
                   else jsonb_build_object('seats', bp.seat_limit, 'wells', (bp.limits->>'wells')::int, 'retention_days', (bp.limits->>'retention_days')::int) end,
    'usage', jsonb_build_object('seats', (select count(*) from organization_members where organization_id=og.id), 'wells', (select count(*) from wells where organization_id=og.id)),
    'read_only', not (adm or (og.billing_status in ('active','past_due') and (og.billing_plan_code in ('pilot','enterprise') or og.paid_until is null or og.paid_until + interval '7 days' > now())))
  ) into r from organizations og left join billing_plans bp on bp.code = og.billing_plan_code where og.id = o;
  return r;
end $$;

-- Administrators are exempt from plan well limits
create or replace function public.enforce_well_limit() returns trigger language plpgsql security definer set search_path = public as $$
declare _lim int; _cnt int;
begin
  if public.is_platform_admin() then return new; end if;
  select (bp.limits->>'wells')::int into _lim from public.organizations o join public.billing_plans bp on bp.code = o.billing_plan_code where o.id = new.organization_id;
  if _lim is not null then
    select count(*) into _cnt from public.wells where organization_id = new.organization_id;
    if _cnt >= _lim then raise exception 'plan_limit_wells: your plan includes % wells. Upgrade to add more.', _lim using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;

-- 4. Payment activation. Called by the paystack-webhook edge function (service role) after a verified charge,
--    and by the administrator for offline payments. Idempotent on the provider reference.
create or replace function public.apply_payment(_org uuid, _plan text, _months int, _amount_cents int, _provider text, _reference text)
returns boolean language plpgsql security definer set search_path = public as $$
declare _m int := greatest(least(coalesce(_months,1),36),1);
begin
  if not (coalesce(auth.role(),'') = 'service_role' or public.is_platform_admin()) then raise exception 'forbidden' using errcode='42501'; end if;
  if not exists (select 1 from billing_plans where code=_plan and monthly_price_cents > 0) then raise exception 'unknown or unpaid plan'; end if;
  if _amount_cents is null or _amount_cents <= 0 then raise exception 'amount must be positive'; end if;
  if exists (select 1 from billing_events where provider=_provider and provider_event_id=_reference) then return false; end if;
  insert into billing_events(organization_id, provider, provider_event_id, event_type, payload, processed_at)
  values (_org, _provider, _reference, 'payment.recorded', jsonb_build_object('amount_cents',_amount_cents,'reference',_reference,'plan',_plan,'months',_m,'recorded_by',auth.uid()), now());
  update organizations set billing_plan_code=_plan, billing_status='active', trial_ends_at=null,
    paid_until = greatest(coalesce(paid_until, now()), now()) + make_interval(months => _m), updated_at=now() where id=_org;
  insert into platform_audit_events(actor_user_id, organization_id, action, target_type, target_id, metadata)
  values (auth.uid(), _org, 'org.payment_applied', 'organization', _org::text, jsonb_build_object('plan',_plan,'months',_m,'amount_cents',_amount_cents,'provider',_provider));
  return true;
end $$;
revoke execute on function public.apply_payment(uuid,text,int,int,text,text) from public, anon;
grant execute on function public.apply_payment(uuid,text,int,int,text,text) to authenticated, service_role;

-- 5. Hardening: signed-out visitors cannot call internal or admin functions; payment activation is service-role only.
revoke execute on function public.admin_extend_trial(uuid,integer), public.admin_list_users(), public.admin_update_lead(uuid,text,text), public.current_user_org_id(), public.current_user_org_ids(), public.has_entitlement(uuid,text), public.has_org_role(uuid,text[]), public.is_platform_admin(), public.org_entitlements(uuid), public.admin_list_organizations(), public.admin_platform_stats(), public.admin_set_org_plan(uuid,text,text), public.admin_record_payment(uuid,integer,text), public.can_write_org(uuid), public.current_org_id(), public.is_org_admin(uuid), public.is_org_member(uuid), public.invite_member(uuid,text,text) from public, anon;
grant execute on function public.admin_extend_trial(uuid,integer), public.admin_list_users(), public.admin_update_lead(uuid,text,text), public.current_user_org_id(), public.current_user_org_ids(), public.has_entitlement(uuid,text), public.has_org_role(uuid,text[]), public.is_platform_admin(), public.org_entitlements(uuid), public.admin_list_organizations(), public.admin_platform_stats(), public.admin_set_org_plan(uuid,text,text), public.admin_record_payment(uuid,integer,text), public.can_write_org(uuid), public.current_org_id(), public.is_org_admin(uuid), public.is_org_member(uuid), public.invite_member(uuid,text,text) to authenticated, service_role;
revoke execute on function public.apply_payment(uuid,text,int,int,text,text) from public, anon, authenticated;
grant execute on function public.apply_payment(uuid,text,int,int,text,text) to service_role;
alter function public.tg_free_plan_no_trial() set search_path = public;
alter function public.tg_company_login_log_guard() set search_path = public;
