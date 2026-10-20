-- FMM DrillSense: SaaS multi-tenancy + admin console foundations.
-- ALREADY APPLIED to the live project as migration `saas_multitenancy_admin_console`.
-- Kept here so the repository matches production.

-- 1. Sales leads inbox (written by the public website, read by platform admins)
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null check (char_length(full_name) between 2 and 120),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  company text check (char_length(company) <= 160),
  role_title text check (char_length(role_title) <= 120),
  interest text not null default 'demo' check (interest in ('demo','enterprise','pricing','other')),
  message text check (char_length(message) <= 2000),
  status text not null default 'new' check (status in ('new','contacted','qualified','won','lost')),
  notes text
);
alter table public.leads enable row level security;
create policy leads_admin_all on public.leads for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());

create or replace function public.submit_lead(_full_name text,_email text,_company text,_role_title text,_interest text,_message text)
returns boolean language plpgsql security definer set search_path=public as $$
begin
  if (select count(*) from public.leads where lower(email)=lower(_email) and created_at > now()-interval '1 hour') >= 3 then return false; end if;
  insert into public.leads(full_name,email,company,role_title,interest,message)
  values (trim(_full_name),trim(_email),nullif(trim(_company),''),nullif(trim(_role_title),''),coalesce(nullif(_interest,''),'demo'),nullif(trim(_message),''));
  return true;
end $$;

-- 2. Platform-admin visibility across tenants
create policy orgs_platform_admin_read on public.organizations for select to authenticated using (public.is_platform_admin());
create policy orgs_platform_admin_update on public.organizations for update to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy members_platform_admin_read on public.organization_members for select to authenticated using (public.is_platform_admin());
create policy profiles_platform_admin_read on public.profiles for select to authenticated using (public.is_platform_admin());
create policy wells_platform_admin_read on public.wells for select to authenticated using (public.is_platform_admin());

-- 3. Admin analytics
create or replace function public.admin_platform_stats() returns jsonb language plpgsql stable security definer set search_path=public as $$
declare r jsonb;
begin
  if not public.is_platform_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  select jsonb_build_object(
    'organizations', (select count(*) from organizations),
    'users', (select count(*) from profiles),
    'wells', (select count(*) from wells),
    'open_alerts', (select count(*) from alerts where status in ('active','open','new')),
    'new_leads', (select count(*) from leads where status='new'),
    'trialing', (select count(*) from organizations where billing_status='trial'),
    'paying', (select count(*) from organizations where billing_status='active' and billing_plan_code<>'pilot'),
    'mrr_cents', coalesce((select sum(bp.monthly_price_cents) from organizations o join billing_plans bp on bp.code=o.billing_plan_code where o.billing_status='active'),0),
    'by_plan', coalesce((select jsonb_object_agg(billing_plan_code,c) from (select billing_plan_code,count(*) c from organizations group by 1) t),'{}'::jsonb),
    'signups_30d', coalesce((select jsonb_agg(jsonb_build_object('day',d,'count',c) order by d) from (select date_trunc('day',created_date)::date d,count(*) c from profiles where created_date>now()-interval '30 days' group by 1) s),'[]'::jsonb)
  ) into r;
  return r;
end $$;

create or replace function public.admin_list_organizations()
returns table(id uuid,name text,slug text,plan_code text,status text,trial_ends_at timestamptz,created_date timestamptz,members bigint,wells bigint,monthly_cents integer)
language plpgsql stable security definer set search_path=public as $$
begin
  if not public.is_platform_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return query
  select o.id,o.name,o.slug,o.billing_plan_code,o.billing_status,o.trial_ends_at,o.created_date,
    (select count(*) from organization_members m where m.organization_id=o.id),
    (select count(*) from wells w where w.organization_id=o.id),
    coalesce(bp.monthly_price_cents,0)
  from organizations o left join billing_plans bp on bp.code=o.billing_plan_code
  order by o.created_date desc;
end $$;

-- 4. Team invites with seat-limit enforcement
create table if not exists public.organization_invites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  role text not null default 'engineer' check (role in ('admin','engineer','viewer')),
  invited_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '14 days',
  accepted_at timestamptz
);
alter table public.organization_invites enable row level security;
create policy invites_admin_read on public.organization_invites for select to authenticated using (public.is_org_admin(organization_id) or public.is_platform_admin());
create policy invites_admin_delete on public.organization_invites for delete to authenticated using (public.is_org_admin(organization_id));

create or replace function public.invite_member(_org uuid,_email text,_role text default 'engineer')
returns uuid language plpgsql security definer set search_path=public as $$
declare _limit int; _used int; _id uuid;
begin
  if not public.is_org_admin(_org) then raise exception 'forbidden' using errcode='42501'; end if;
  select bp.seat_limit into _limit from organizations o join billing_plans bp on bp.code=o.billing_plan_code where o.id=_org;
  select (select count(*) from organization_members where organization_id=_org)+(select count(*) from organization_invites where organization_id=_org and accepted_at is null and expires_at>now()) into _used;
  if _limit is not null and _used>=_limit then raise exception 'seat limit reached - upgrade your plan' using errcode='P0001'; end if;
  insert into organization_invites(organization_id,email,role,invited_by) values (_org,lower(trim(_email)),_role,auth.uid()) returning id into _id;
  return _id;
end $$;

-- 5. Sign-up: every new company gets its own private workspace on a 14-day trial.
--    (Superseded by the version in 20261020081000_plan_enforcement_and_entitlements.sql.)
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare _default uuid; _has_members boolean; _org uuid; _company text; _name text; _slug text; _invite record;
begin
  select id into _default from public.organizations where is_default limit 1;
  if _default is null then
    insert into public.organizations(name,slug,is_default) values ('FMM DrillSense','fmm-drillsense',true) returning id into _default;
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
  _slug := lower(regexp_replace(_company,'[^a-zA-Z0-9]+','-','g'))||'-'||substr(replace(new.id::text,'-',''),1,6);
  insert into public.organizations(name,slug,is_default,billing_plan_code,billing_status,billing_email,trial_ends_at)
  values (_company,_slug,false,'pilot','trial',new.email,now()+interval '14 days') returning id into _org;
  insert into public.profiles(id,email,full_name,role,default_org_id) values (new.id,new.email,_name,'user',_org) on conflict (id) do nothing;
  insert into public.organization_members(organization_id,user_id,role) values (_org,new.id,'owner') on conflict do nothing;
  return new;
end $$;

-- 6. Lock internal helpers away from logged-out callers
revoke execute on function public.consume_org_usage(uuid,text,bigint) from anon;
revoke execute on function public.current_user_org_id() from anon;
revoke execute on function public.current_user_org_ids() from anon;
revoke execute on function public.has_entitlement(uuid,text) from anon;
revoke execute on function public.has_org_role(uuid,text[]) from anon;
revoke execute on function public.is_platform_admin() from anon;
revoke execute on function public.admin_platform_stats() from anon;
revoke execute on function public.admin_list_organizations() from anon;
revoke execute on function public.invite_member(uuid,text,text) from anon;
grant execute on function public.submit_lead(text,text,text,text,text,text) to anon, authenticated;

-- Plan ladder: Pilot (free trial) -> Professional -> Team -> Enterprise
insert into public.billing_plans(code,name,description,monthly_price_cents,annual_price_cents,seat_limit,limits,features,is_active)
values ('professional','Professional','For a single asset team: live monitoring, engineering calculators and AI triage.',49900,499000,10,
  '{"wells":10,"retention_days":180}','{"anomaly_triage":true,"decision_learning":true}',true)
on conflict (code) do nothing;
