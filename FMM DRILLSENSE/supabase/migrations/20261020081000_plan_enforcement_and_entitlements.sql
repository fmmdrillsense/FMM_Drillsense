-- FMM DrillSense: plan enforcement, entitlements and admin RPCs.
-- NOT YET APPLIED to the live project (the database write was cancelled). Apply with the Supabase
-- SQL editor, `supabase db push`, or ask Claude to apply it. Idempotent: safe to re-run.
--
-- Note: organizations.billing_status allows only trial | active | past_due | cancelled | paused.

-- The owner organization is never metered or locked.
update public.organizations set billing_plan_code='enterprise', billing_status='active', trial_ends_at=null where is_default;

-- Every organization needs a settings row (thresholds, AI and integration preferences).
insert into public.platform_config(organization_id, company_name)
select o.id, o.name from public.organizations o
 where not exists (select 1 from public.platform_config c where c.organization_id=o.id);

-- Writers lose write access when the trial ends or the account is paused/cancelled.
-- Reads stay available so safety-relevant history is never held hostage.
create or replace function public.can_write_org(_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organization_members m join public.organizations o on o.id = m.organization_id
     where m.organization_id = _org and m.user_id = auth.uid() and m.role in ('owner','admin','engineer')
       and (o.billing_status in ('active','past_due')
            or (o.billing_status = 'trial' and coalesce(o.trial_ends_at, now() + interval '1 day') > now())))
$$;

-- Plan well limit
create or replace function public.enforce_well_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare _lim int; _cnt int;
begin
  select (bp.limits->>'wells')::int into _lim from public.organizations o join public.billing_plans bp on bp.code = o.billing_plan_code where o.id = new.organization_id;
  if _lim is not null then
    select count(*) into _cnt from public.wells where organization_id = new.organization_id;
    if _cnt >= _lim then raise exception 'plan_limit_wells: your plan includes % wells. Upgrade to add more.', _lim using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;
drop trigger if exists enforce_well_limit on public.wells;
create trigger enforce_well_limit before insert on public.wells for each row execute function public.enforce_well_limit();

-- One call gives the UI plan, usage and read-only state
create or replace function public.org_entitlements(_org uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare o uuid := coalesce(_org, public.current_org_id()); r jsonb;
begin
  if o is null then return null; end if;
  if not (public.is_org_member(o) or public.is_platform_admin()) then raise exception 'forbidden' using errcode='42501'; end if;
  select jsonb_build_object(
    'organization_id', og.id, 'organization_name', og.name,
    'plan', bp.code, 'plan_name', bp.name, 'status', og.billing_status, 'trial_ends_at', og.trial_ends_at,
    'trial_days_left', case when og.billing_status='trial' and og.trial_ends_at is not null then greatest(0, ceil(extract(epoch from (og.trial_ends_at - now()))/86400))::int end,
    'effective_status', case when og.billing_status='trial' and og.trial_ends_at is not null and og.trial_ends_at <= now() then 'trial_expired' else og.billing_status end,
    'features', coalesce(bp.features,'{}'::jsonb),
    'limits', jsonb_build_object('seats', bp.seat_limit, 'wells', (bp.limits->>'wells')::int, 'retention_days', (bp.limits->>'retention_days')::int),
    'usage', jsonb_build_object('seats', (select count(*) from organization_members where organization_id=og.id), 'wells', (select count(*) from wells where organization_id=og.id)),
    'read_only', not (og.billing_status in ('active','past_due') or (og.billing_status='trial' and coalesce(og.trial_ends_at, now()+interval '1 day') > now()))
  ) into r from organizations og left join billing_plans bp on bp.code = og.billing_plan_code where og.id = o;
  return r;
end $$;

-- Registration is self-serve; the legacy access-code gate is off for public sign-up.
create or replace function public.get_platform_public()
returns table(id uuid, company_name text, welcome_message text, requires_access_code boolean)
language sql stable security definer set search_path = public as $$
  select c.id, c.company_name, c.welcome_message, false from public.organizations o join public.platform_config c on c.organization_id = o.id where o.is_default limit 1
$$;

create or replace function public.admin_list_users()
returns table(user_id uuid,email text,full_name text,platform_role text,org_name text,org_role text,created_at timestamptz,last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return query select p.id,p.email,p.full_name,p.role,o.name,m.role,p.created_date,u.last_sign_in_at
    from profiles p left join organization_members m on m.user_id=p.id left join organizations o on o.id=m.organization_id left join auth.users u on u.id=p.id
    order by p.created_date desc;
end $$;

create or replace function public.admin_set_org_plan(_org uuid,_plan text,_status text)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.is_platform_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  if _status not in ('trial','active','past_due','paused','cancelled') then raise exception 'invalid status'; end if;
  if not exists (select 1 from billing_plans where code=_plan) then raise exception 'unknown plan'; end if;
  update organizations set billing_plan_code=_plan, billing_status=_status,
    trial_ends_at = case when _status='trial' then coalesce(trial_ends_at, now()+interval '14 days') else trial_ends_at end, updated_at=now() where id=_org;
  insert into platform_audit_events(actor_user_id,organization_id,action,target_type,target_id,metadata)
  values (auth.uid(),_org,'org.plan_changed','organization',_org::text,jsonb_build_object('plan',_plan,'status',_status));
end $$;

create or replace function public.admin_extend_trial(_org uuid,_days int)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.is_platform_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  update organizations set billing_status='trial', trial_ends_at=greatest(coalesce(trial_ends_at,now()),now())+make_interval(days=>least(greatest(_days,1),90)) where id=_org;
  insert into platform_audit_events(actor_user_id,organization_id,action,target_type,target_id,metadata)
  values (auth.uid(),_org,'org.trial_extended','organization',_org::text,jsonb_build_object('days',_days));
end $$;

create or replace function public.admin_update_lead(_id uuid,_status text,_notes text)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.is_platform_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  update leads set status=_status, notes=_notes where id=_id;
end $$;

-- Self-serve sign-up must also create the tenant settings row.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare _default uuid; _has_members boolean; _org uuid; _company text; _name text; _slug text; _invite record;
begin
  select id into _default from public.organizations where is_default limit 1;
  if _default is null then
    insert into public.organizations(name,slug,is_default,billing_plan_code,billing_status) values ('FMM DrillSense','fmm-drillsense',true,'enterprise','active') returning id into _default;
    insert into public.platform_config(organization_id) values (_default);
  end if;
  select exists(select 1 from public.organization_members where organization_id=_default) into _has_members;
  _name := coalesce(nullif(new.raw_user_meta_data->>'full_name',''), new.email);
  if not _has_members then
    insert into public.profiles(id,email,full_name,role,default_org_id) values (new.id,new.email,_name,'admin',_default) on conflict (id) do nothing;
    insert into public.organization_members(organization_id,user_id,role) values (_default,new.id,'owner') on conflict do nothing;
    return new;
  end if;
  select * into _invite from public.organization_invites where lower(email)=lower(new.email) and accepted_at is null and expires_at>now() order by created_at desc limit 1;
  if found then
    insert into public.profiles(id,email,full_name,role,default_org_id) values (new.id,new.email,_name,'user',_invite.organization_id) on conflict (id) do nothing;
    insert into public.organization_members(organization_id,user_id,role) values (_invite.organization_id,new.id,_invite.role) on conflict do nothing;
    update public.organization_invites set accepted_at=now() where id=_invite.id;
    return new;
  end if;
  _company := coalesce(nullif(trim(new.raw_user_meta_data->>'company'),''), _name||'''s Workspace');
  _slug := trim(both '-' from lower(regexp_replace(_company,'[^a-zA-Z0-9]+','-','g')))||'-'||substr(replace(new.id::text,'-',''),1,6);
  insert into public.organizations(name,slug,is_default,billing_plan_code,billing_status,billing_email,trial_ends_at)
  values (_company,_slug,false,'pilot','trial',new.email,now()+interval '14 days') returning id into _org;
  insert into public.platform_config(organization_id, company_name) values (_org,_company);
  insert into public.profiles(id,email,full_name,role,default_org_id) values (new.id,new.email,_name,'admin',_org) on conflict (id) do nothing;
  insert into public.organization_members(organization_id,user_id,role) values (_org,new.id,'owner') on conflict do nothing;
  return new;
end $$;

revoke execute on function public.org_entitlements(uuid) from anon;
revoke execute on function public.admin_list_users() from anon;
revoke execute on function public.admin_set_org_plan(uuid,text,text) from anon;
revoke execute on function public.admin_extend_trial(uuid,int) from anon;
revoke execute on function public.admin_update_lead(uuid,text,text) from anon;
revoke execute on function public.enforce_well_limit() from anon, authenticated;
