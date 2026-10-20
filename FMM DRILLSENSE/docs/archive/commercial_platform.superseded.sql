-- FMM DrillSense commercial platform layer
-- Adds: platform administrators, plans, subscriptions, invoices, leads, legal acceptances,
-- plan-limit enforcement, read-only mode for lapsed accounts, and audited admin RPCs.
-- Safe to re-run: every object is created idempotently.

-- ---------------------------------------------------------------------------
-- 1. Platform administrators (the product owner). Deliberately NOT profiles.role,
--    because users can update their own profile row.
-- ---------------------------------------------------------------------------
create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from anon, authenticated;

create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid())
$$;
revoke execute on function public.is_platform_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated;

-- Internal guard for other SECURITY DEFINER functions; not callable through the API.
create or replace function public._require_platform_admin()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.platform_admins where user_id = auth.uid()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;
revoke all on function public._require_platform_admin() from public, anon, authenticated;

-- Seed the existing owner account as platform admin.
insert into public.platform_admins (user_id, note)
select p.id, 'initial owner'
  from public.profiles p
 where p.role = 'admin'
   and exists (select 1 from public.organization_members m where m.user_id = p.id and m.role = 'owner')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 2. Organization status (suspension is controlled only by platform admins)
-- ---------------------------------------------------------------------------
alter table public.organizations
  add column if not exists status text not null default 'active',
  add column if not exists suspended_reason text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'organizations_status_check') then
    alter table public.organizations add constraint organizations_status_check check (status in ('active','suspended'));
  end if;
end $$;

create or replace function public.guard_org_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.status is distinct from old.status or new.suspended_reason is distinct from old.suspended_reason)
     and not public.is_platform_admin() then
    raise exception 'only platform administrators can change organization status' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists guard_org_status on public.organizations;
create trigger guard_org_status before update on public.organizations
  for each row execute function public.guard_org_status();

-- Invite codes must be unique across tenants so a code identifies exactly one organization.
create unique index if not exists platform_config_access_code_unique
  on public.platform_config (upper(trim(access_code))) where coalesce(trim(access_code), '') <> '';

-- ---------------------------------------------------------------------------
-- 3. Plans
-- ---------------------------------------------------------------------------
create table if not exists public.plans (
  code text primary key,
  name text not null,
  tagline text,
  price_monthly_cents integer not null default 0 check (price_monthly_cents >= 0),
  price_annual_cents integer not null default 0 check (price_annual_cents >= 0),
  currency text not null default 'USD',
  seat_limit integer check (seat_limit is null or seat_limit > 0),
  well_limit integer check (well_limit is null or well_limit > 0),
  features jsonb not null default '[]'::jsonb,
  is_public boolean not null default true,
  is_custom_pricing boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.plans enable row level security;
revoke all on public.plans from anon;
grant select on public.plans to anon;

drop policy if exists plans_anon_read on public.plans;
create policy plans_anon_read on public.plans for select to anon using (is_public);
drop policy if exists plans_auth_read on public.plans;
create policy plans_auth_read on public.plans for select to authenticated using (is_public or public.is_platform_admin());
drop policy if exists plans_admin_write on public.plans;
create policy plans_admin_write on public.plans for all to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());

-- Starting price hypotheses. Validate with pilot customers and edit from the admin console.
insert into public.plans (code, name, tagline, price_monthly_cents, price_annual_cents, seat_limit, well_limit, features, is_public, is_custom_pricing, sort_order) values
 ('team', 'Team', 'For a single rig team or small operator',
   49000, 490000, 5, 3,
   '["live_monitor","alerts","well_control","analytics","engineering_calcs","email_support"]', true, false, 10),
 ('professional', 'Professional', 'For operators running multiple wells and rigs',
   149000, 1490000, 25, 15,
   '["live_monitor","alerts","well_control","analytics","engineering_calcs","email_support","ai_copilot","risk_center","simulator","optimization","historical","connectors","api_access","audit_export","priority_support"]', true, false, 20),
 ('enterprise', 'Enterprise', 'For national oil companies, majors and service companies',
   0, 0, null, null,
   '["live_monitor","alerts","well_control","analytics","engineering_calcs","email_support","ai_copilot","risk_center","simulator","optimization","historical","connectors","api_access","audit_export","priority_support","sso","sla","dedicated_support","custom_integrations","dpa"]', true, true, 30),
 ('internal', 'Internal', 'Owner organization, not for sale',
   0, 0, null, null,
   '["live_monitor","alerts","well_control","analytics","engineering_calcs","email_support","ai_copilot","risk_center","simulator","optimization","historical","connectors","api_access","audit_export","priority_support","sso","sla","dedicated_support","custom_integrations","dpa"]', false, false, 99)
on conflict (code) do nothing;

-- ---------------------------------------------------------------------------
-- 4. Subscriptions and invoices
-- ---------------------------------------------------------------------------
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations(id) on delete cascade,
  plan_code text not null references public.plans(code),
  status text not null default 'trialing' check (status in ('trialing','active','past_due','canceled','suspended')),
  billing_interval text not null default 'monthly' check (billing_interval in ('monthly','annual')),
  seats integer check (seats is null or seats > 0),
  trial_ends_at timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  custom_price_cents integer check (custom_price_cents is null or custom_price_cents >= 0), -- monthly-equivalent negotiated price
  payment_provider text not null default 'manual',
  provider_customer_id text,
  provider_subscription_id text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon;
drop policy if exists subscriptions_read on public.subscriptions;
create policy subscriptions_read on public.subscriptions for select to authenticated
  using (public.is_org_member(organization_id) or public.is_platform_admin());

create sequence if not exists public.invoice_seq;
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  number text not null unique,
  status text not null default 'open' check (status in ('draft','open','paid','void','uncollectible')),
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'USD',
  description text,
  period_start date,
  period_end date,
  issued_at timestamptz not null default now(),
  due_at timestamptz,
  paid_at timestamptz,
  provider_ref text,
  created_by uuid
);
create index if not exists invoices_org_idx on public.invoices (organization_id, issued_at desc);
alter table public.invoices enable row level security;
revoke all on public.invoices from anon;
drop policy if exists invoices_read on public.invoices;
create policy invoices_read on public.invoices for select to authenticated
  using (public.is_org_admin(organization_id) or public.is_platform_admin());

-- Backfill: the owner organization gets an internal, always-active subscription.
insert into public.subscriptions (organization_id, plan_code, status)
select o.id, 'internal', 'active' from public.organizations o
 where not exists (select 1 from public.subscriptions s where s.organization_id = o.id)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 5. Leads (demo requests, upgrade requests) and legal acceptances
-- ---------------------------------------------------------------------------
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  work_email text not null,
  company text,
  job_title text,
  fleet_size text,
  message text,
  source text not null default 'website',
  status text not null default 'new' check (status in ('new','contacted','qualified','won','lost')),
  notes text
);
alter table public.leads enable row level security;
revoke all on public.leads from anon;
drop policy if exists leads_admin_all on public.leads;
create policy leads_admin_all on public.leads for all to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());

create or replace function public.submit_lead(
  _name text, _email text, _company text default null, _job_title text default null,
  _fleet_size text default null, _message text default null, _source text default 'website')
returns uuid language plpgsql security definer set search_path = public as $$
declare _id uuid;
begin
  if length(trim(coalesce(_name,''))) not between 2 and 120 then raise exception 'Please enter your name.'; end if;
  if _email is null or _email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(_email) > 200 then raise exception 'Please enter a valid work email.'; end if;
  if length(coalesce(_message,'')) > 4000 then raise exception 'Message is too long.'; end if;
  if (select count(*) from public.leads where lower(work_email) = lower(trim(_email)) and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'Too many requests. Please try again later.';
  end if;
  insert into public.leads (name, work_email, company, job_title, fleet_size, message, source)
  values (trim(_name), lower(trim(_email)), left(trim(coalesce(_company,'')),160), left(trim(coalesce(_job_title,'')),120),
          left(trim(coalesce(_fleet_size,'')),60), nullif(trim(coalesce(_message,'')),''), left(coalesce(_source,'website'),40))
  returning id into _id;
  return _id;
end $$;
revoke execute on function public.submit_lead(text,text,text,text,text,text,text) from public;
grant execute on function public.submit_lead(text,text,text,text,text,text,text) to anon, authenticated;

create table if not exists public.legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete set null,
  document text not null check (document in ('terms','privacy','aup','dpa')),
  version text not null,
  accepted_at timestamptz not null default now(),
  unique (user_id, document, version)
);
alter table public.legal_acceptances enable row level security;
revoke all on public.legal_acceptances from anon;
drop policy if exists legal_read on public.legal_acceptances;
create policy legal_read on public.legal_acceptances for select to authenticated
  using (user_id = auth.uid() or public.is_platform_admin());

create or replace function public.accept_legal(_version text)
returns void language plpgsql security definer set search_path = public as $$
declare _doc text;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if coalesce(trim(_version),'') = '' then raise exception 'version required'; end if;
  foreach _doc in array array['terms','privacy','aup'] loop
    insert into public.legal_acceptances (user_id, organization_id, document, version)
    values (auth.uid(), public.current_org_id(), _doc, _version)
    on conflict do nothing;
  end loop;
end $$;
revoke execute on function public.accept_legal(text) from public, anon;
grant execute on function public.accept_legal(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Platform audit trail (written only by admin functions)
-- ---------------------------------------------------------------------------
create table if not exists public.platform_audit (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  target_org uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.platform_audit enable row level security;
revoke all on public.platform_audit from anon;
drop policy if exists platform_audit_read on public.platform_audit;
create policy platform_audit_read on public.platform_audit for select to authenticated using (public.is_platform_admin());

-- ---------------------------------------------------------------------------
-- 7. Plan limits and read-only mode
-- ---------------------------------------------------------------------------
create or replace function public.org_plan_limits(_org uuid)
returns table (plan_code text, seat_limit integer, well_limit integer)
language sql stable security definer set search_path = public as $$
  select p.code, coalesce(s.seats, p.seat_limit), p.well_limit
    from public.subscriptions s join public.plans p on p.code = s.plan_code
   where s.organization_id = _org
$$;
revoke all on function public.org_plan_limits(uuid) from public, anon, authenticated;

create or replace function public.enforce_seat_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare _lim integer; _cnt integer;
begin
  select l.seat_limit into _lim from public.org_plan_limits(new.organization_id) l;
  if _lim is not null then
    select count(*) into _cnt from public.organization_members where organization_id = new.organization_id;
    if _cnt >= _lim then
      raise exception 'plan_limit_seats: your plan includes % users. Upgrade to add more.', _lim using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists enforce_seat_limit on public.organization_members;
create trigger enforce_seat_limit before insert on public.organization_members
  for each row execute function public.enforce_seat_limit();

create or replace function public.enforce_well_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare _lim integer; _cnt integer;
begin
  select l.well_limit into _lim from public.org_plan_limits(new.organization_id) l;
  if _lim is not null then
    select count(*) into _cnt from public.wells where organization_id = new.organization_id;
    if _cnt >= _lim then
      raise exception 'plan_limit_wells: your plan includes % wells. Upgrade to add more.', _lim using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists enforce_well_limit on public.wells;
create trigger enforce_well_limit before insert on public.wells
  for each row execute function public.enforce_well_limit();

-- Writers lose write access when the org is suspended, the trial ended, or the subscription is
-- canceled/suspended. Reads stay available so safety-relevant history is never held hostage.
create or replace function public.can_write_org(_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
      from public.organization_members m
      join public.organizations o on o.id = m.organization_id
      left join public.subscriptions s on s.organization_id = o.id
     where m.organization_id = _org
       and m.user_id = auth.uid()
       and m.role in ('owner','admin','engineer')
       and o.status = 'active'
       and (s.id is null
            or s.status in ('active','past_due')
            or (s.status = 'trialing' and coalesce(s.trial_ends_at, now() + interval '1 day') > now()))
  )
$$;

create or replace function public.org_entitlements(_org uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare o uuid := coalesce(_org, public.current_org_id()); r jsonb;
begin
  if o is null then return null; end if;
  if not (public.is_org_member(o) or public.is_platform_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'organization_id', og.id,
    'organization_name', og.name,
    'org_status', og.status,
    'plan', p.code,
    'plan_name', p.name,
    'status', s.status,
    'effective_status', case
        when og.status <> 'active' then 'suspended'
        when s.status = 'trialing' and coalesce(s.trial_ends_at, now() + interval '1 day') <= now() then 'trial_expired'
        else coalesce(s.status, 'active') end,
    'billing_interval', s.billing_interval,
    'trial_ends_at', s.trial_ends_at,
    'current_period_end', s.current_period_end,
    'cancel_at_period_end', coalesce(s.cancel_at_period_end, false),
    'features', coalesce(p.features, '[]'::jsonb),
    'limits', jsonb_build_object('seats', coalesce(s.seats, p.seat_limit), 'wells', p.well_limit),
    'usage', jsonb_build_object(
        'seats', (select count(*) from public.organization_members where organization_id = og.id),
        'wells', (select count(*) from public.wells where organization_id = og.id)),
    'read_only', not (og.status = 'active' and (s.id is null or s.status in ('active','past_due')
                  or (s.status = 'trialing' and coalesce(s.trial_ends_at, now() + interval '1 day') > now())))
  ) into r
  from public.organizations og
  left join public.subscriptions s on s.organization_id = og.id
  left join public.plans p on p.code = s.plan_code
  where og.id = o;
  return r;
end $$;
revoke execute on function public.org_entitlements(uuid) from public, anon;
grant execute on function public.org_entitlements(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Sign-up: each new customer gets an isolated organization on a 14-day trial.
--    Invite codes still add teammates to an existing organization.
-- ---------------------------------------------------------------------------
create or replace function public.verify_access_code(_code text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.platform_config c
     where coalesce(trim(c.access_code), '') <> ''
       and upper(trim(c.access_code)) = upper(trim(coalesce(_code, '')))
  )
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  _meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  _supplied text := upper(trim(coalesce(_meta->>'access_code', '')));
  _name text := coalesce(nullif(trim(_meta->>'full_name'), ''), new.email);
  _company text := nullif(left(trim(coalesce(_meta->>'company_name', '')), 160), '');
  _terms text := nullif(trim(coalesce(_meta->>'terms_version', '')), '');
  _org uuid; _default uuid; _slug text; _doc text; _bootstrap boolean;
begin
  _bootstrap := not exists (select 1 from public.platform_admins);

  if _bootstrap then
    -- Fresh deployment: the first account becomes platform admin and owns the internal organization.
    select id into _default from public.organizations where is_default limit 1;
    if _default is null then
      insert into public.organizations (name, slug, is_default) values ('FMM DrillSense', 'fmm-drillsense', true) returning id into _default;
      insert into public.platform_config (organization_id) values (_default);
    end if;
    insert into public.subscriptions (organization_id, plan_code, status) values (_default, 'internal', 'active') on conflict do nothing;
    insert into public.platform_admins (user_id, note) values (new.id, 'bootstrap') on conflict do nothing;
    insert into public.profiles (id, email, full_name, role, default_org_id) values (new.id, new.email, _name, 'admin', _default) on conflict (id) do nothing;
    insert into public.organization_members (organization_id, user_id, role) values (_default, new.id, 'owner') on conflict do nothing;
    _org := _default;
  elsif _supplied <> '' then
    select c.organization_id into _org from public.platform_config c
     where upper(trim(c.access_code)) = _supplied limit 1;
    if _org is null then raise exception 'Invalid access code' using errcode = '28000'; end if;
    insert into public.profiles (id, email, full_name, role, default_org_id) values (new.id, new.email, _name, 'user', _org) on conflict (id) do nothing;
    insert into public.organization_members (organization_id, user_id, role) values (_org, new.id, 'engineer') on conflict do nothing;
  else
    _slug := trim(both '-' from regexp_replace(lower(coalesce(_company, split_part(new.email, '@', 1))), '[^a-z0-9]+', '-', 'g'));
    if _slug = '' then _slug := 'org'; end if;
    _slug := left(_slug, 40) || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 5);
    insert into public.organizations (name, slug) values (coalesce(_company, _name || '''s organization'), _slug) returning id into _org;
    insert into public.platform_config (organization_id, company_name) values (_org, coalesce(_company, _name || '''s organization'));
    insert into public.subscriptions (organization_id, plan_code, status, trial_ends_at)
      values (_org, 'professional', 'trialing', now() + interval '14 days');
    insert into public.profiles (id, email, full_name, role, default_org_id) values (new.id, new.email, _name, 'admin', _org) on conflict (id) do nothing;
    insert into public.organization_members (organization_id, user_id, role) values (_org, new.id, 'owner') on conflict do nothing;
  end if;

  if _terms is not null then
    foreach _doc in array array['terms','privacy','aup'] loop
      insert into public.legal_acceptances (user_id, organization_id, document, version)
      values (new.id, _org, _doc, _terms) on conflict do nothing;
    end loop;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- 9. Platform admin RPCs (all audited, all gated by _require_platform_admin)
-- ---------------------------------------------------------------------------
create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform public._require_platform_admin();
  select jsonb_build_object(
    'orgs_total',       (select count(*) from public.organizations),
    'orgs_active',      (select count(*) from public.subscriptions where status = 'active'),
    'orgs_trialing',    (select count(*) from public.subscriptions where status = 'trialing' and coalesce(trial_ends_at, now()) > now()),
    'orgs_trial_expired', (select count(*) from public.subscriptions where status = 'trialing' and coalesce(trial_ends_at, now()) <= now()),
    'orgs_past_due',    (select count(*) from public.subscriptions where status = 'past_due'),
    'orgs_canceled',    (select count(*) from public.subscriptions where status in ('canceled','suspended')),
    'orgs_suspended',   (select count(*) from public.organizations where status = 'suspended'),
    'users_total',      (select count(*) from public.profiles),
    'wells_total',      (select count(*) from public.wells),
    'mrr_cents',        coalesce((select sum(case when s.status in ('active','past_due') and p.code <> 'internal' then
                           coalesce(s.custom_price_cents, case s.billing_interval when 'annual' then round(p.price_annual_cents / 12.0)::int else p.price_monthly_cents end) else 0 end)
                           from public.subscriptions s join public.plans p on p.code = s.plan_code), 0),
    'trials_expiring_7d', (select count(*) from public.subscriptions where status = 'trialing' and trial_ends_at between now() and now() + interval '7 days'),
    'new_orgs_30d',     (select count(*) from public.organizations where created_date > now() - interval '30 days'),
    'new_users_30d',    (select count(*) from public.profiles where created_date > now() - interval '30 days'),
    'new_leads',        (select count(*) from public.leads where status = 'new'),
    'open_invoices_cents', coalesce((select sum(amount_cents) from public.invoices where status = 'open'), 0),
    'collected_30d_cents', coalesce((select sum(amount_cents) from public.invoices where status = 'paid' and paid_at > now() - interval '30 days'), 0)
  ) into r;
  return r;
end $$;

create or replace function public.admin_growth(_days integer default 30)
returns table (day date, new_orgs integer, new_users integer)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_platform_admin();
  _days := greatest(1, least(coalesce(_days, 30), 365));
  return query
    select d::date,
           (select count(*)::int from public.organizations o where o.created_date::date = d::date),
           (select count(*)::int from public.profiles p where p.created_date::date = d::date)
      from generate_series(current_date - (_days - 1), current_date, interval '1 day') d
     order by 1;
end $$;

create or replace function public.admin_list_organizations()
returns table (
  id uuid, name text, slug text, org_status text, created_date timestamptz, owner_email text,
  plan_code text, sub_status text, billing_interval text, trial_ends_at timestamptz,
  current_period_end timestamptz, custom_price_cents integer, seats_used bigint, wells_count bigint,
  mrr_cents integer, last_activity timestamptz, notes text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_platform_admin();
  return query
    select o.id, o.name, o.slug, o.status, o.created_date::timestamptz,
           (select pr.email from public.organization_members m join public.profiles pr on pr.id = m.user_id
             where m.organization_id = o.id and m.role = 'owner' order by m.created_date limit 1),
           s.plan_code, s.status, s.billing_interval, s.trial_ends_at, s.current_period_end, s.custom_price_cents,
           (select count(*) from public.organization_members m where m.organization_id = o.id),
           (select count(*) from public.wells w where w.organization_id = o.id),
           case when s.status in ('active','past_due') and p.code <> 'internal' then
             coalesce(s.custom_price_cents, case s.billing_interval when 'annual' then round(p.price_annual_cents / 12.0)::int else p.price_monthly_cents end)
           else 0 end,
           (select max(a.created_at) from public.audit_log a where a.organization_id = o.id),
           s.notes
      from public.organizations o
      left join public.subscriptions s on s.organization_id = o.id
      left join public.plans p on p.code = s.plan_code
     order by o.created_date desc;
end $$;

create or replace function public.admin_list_users()
returns table (
  user_id uuid, email text, full_name text, profile_role text, org_id uuid, org_name text, org_role text,
  created_at timestamptz, last_sign_in_at timestamptz, is_platform_admin boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_platform_admin();
  return query
    select p.id, p.email, p.full_name, p.role, o.id, o.name, m.role,
           p.created_date::timestamptz, u.last_sign_in_at,
           exists (select 1 from public.platform_admins a where a.user_id = p.id)
      from public.profiles p
      left join public.organization_members m on m.user_id = p.id
      left join public.organizations o on o.id = m.organization_id
      left join auth.users u on u.id = p.id
     order by p.created_date desc;
end $$;

create or replace function public.admin_update_subscription(
  _org uuid, _plan text, _status text, _interval text default 'monthly',
  _trial_ends timestamptz default null, _period_end timestamptz default null,
  _custom_price integer default null, _notes text default null)
returns public.subscriptions language plpgsql security definer set search_path = public as $$
declare _before jsonb; _row public.subscriptions;
begin
  perform public._require_platform_admin();
  if not exists (select 1 from public.plans where code = _plan) then raise exception 'unknown plan %', _plan; end if;
  if _status not in ('trialing','active','past_due','canceled','suspended') then raise exception 'invalid status %', _status; end if;
  if _interval not in ('monthly','annual') then raise exception 'invalid billing interval %', _interval; end if;
  select to_jsonb(s) into _before from public.subscriptions s where organization_id = _org;
  insert into public.subscriptions as s (organization_id, plan_code, status, billing_interval, trial_ends_at, current_period_start, current_period_end, custom_price_cents, notes)
  values (_org, _plan, _status, _interval, _trial_ends, case when _status = 'active' then now() end, _period_end, _custom_price, _notes)
  on conflict (organization_id) do update set
    plan_code = excluded.plan_code, status = excluded.status, billing_interval = excluded.billing_interval,
    trial_ends_at = excluded.trial_ends_at,
    current_period_start = case when excluded.status = 'active' and s.status is distinct from 'active' then now() else s.current_period_start end,
    current_period_end = excluded.current_period_end, custom_price_cents = excluded.custom_price_cents,
    notes = coalesce(excluded.notes, s.notes), updated_at = now()
  returning * into _row;
  insert into public.platform_audit (actor, action, target_org, details)
  values (auth.uid(), 'subscription.update', _org, jsonb_build_object('before', _before, 'after', to_jsonb(_row)));
  return _row;
end $$;

create or replace function public.admin_set_org_status(_org uuid, _status text, _reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require_platform_admin();
  if _status not in ('active','suspended') then raise exception 'invalid status'; end if;
  update public.organizations set status = _status, suspended_reason = case when _status = 'suspended' then _reason end where id = _org;
  insert into public.platform_audit (actor, action, target_org, details)
  values (auth.uid(), 'organization.' || _status, _org, jsonb_build_object('reason', _reason));
end $$;

create or replace function public.admin_create_invoice(
  _org uuid, _amount_cents integer, _description text, _period_start date default null,
  _period_end date default null, _due_days integer default 14, _currency text default 'USD')
returns public.invoices language plpgsql security definer set search_path = public as $$
declare _row public.invoices;
begin
  perform public._require_platform_admin();
  if _amount_cents is null or _amount_cents < 0 then raise exception 'invalid amount'; end if;
  insert into public.invoices (organization_id, number, status, amount_cents, currency, description, period_start, period_end, due_at, created_by)
  values (_org, 'FMM-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.invoice_seq')::text, 5, '0'), 'open',
          _amount_cents, upper(coalesce(_currency, 'USD')), _description, _period_start, _period_end,
          now() + make_interval(days => greatest(coalesce(_due_days, 14), 0)), auth.uid())
  returning * into _row;
  insert into public.platform_audit (actor, action, target_org, details)
  values (auth.uid(), 'invoice.create', _org, jsonb_build_object('invoice', _row.number, 'amount_cents', _amount_cents));
  return _row;
end $$;

create or replace function public.admin_set_invoice_status(_id uuid, _status text)
returns public.invoices language plpgsql security definer set search_path = public as $$
declare _row public.invoices;
begin
  perform public._require_platform_admin();
  if _status not in ('draft','open','paid','void','uncollectible') then raise exception 'invalid status'; end if;
  update public.invoices set status = _status, paid_at = case when _status = 'paid' then now() else null end
   where id = _id returning * into _row;
  if _row.id is null then raise exception 'invoice not found'; end if;
  insert into public.platform_audit (actor, action, target_org, details)
  values (auth.uid(), 'invoice.' || _status, _row.organization_id, jsonb_build_object('invoice', _row.number));
  return _row;
end $$;

create or replace function public.admin_list_invoices()
returns table (id uuid, organization_id uuid, org_name text, number text, status text, amount_cents integer,
               currency text, description text, issued_at timestamptz, due_at timestamptz, paid_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_platform_admin();
  return query
    select i.id, i.organization_id, o.name, i.number, i.status, i.amount_cents, i.currency, i.description, i.issued_at, i.due_at, i.paid_at
      from public.invoices i join public.organizations o on o.id = i.organization_id
     order by i.issued_at desc;
end $$;

create or replace function public.admin_set_platform_admin(_email text, _enabled boolean)
returns void language plpgsql security definer set search_path = public as $$
declare _uid uuid;
begin
  perform public._require_platform_admin();
  select id into _uid from auth.users where lower(email) = lower(trim(_email));
  if _uid is null then raise exception 'no user with that email'; end if;
  if _enabled then
    insert into public.platform_admins (user_id, note) values (_uid, 'granted by admin') on conflict do nothing;
  else
    if (select count(*) from public.platform_admins) <= 1 then raise exception 'cannot remove the last platform administrator'; end if;
    delete from public.platform_admins where user_id = _uid;
  end if;
  insert into public.platform_audit (actor, action, details)
  values (auth.uid(), case when _enabled then 'platform_admin.grant' else 'platform_admin.revoke' end, jsonb_build_object('email', _email));
end $$;

-- Only signed-in callers may run admin RPCs; each one still verifies platform-admin status itself.
do $$
declare f text;
begin
  foreach f in array array[
    'admin_overview()', 'admin_growth(integer)', 'admin_list_organizations()', 'admin_list_users()',
    'admin_update_subscription(uuid,text,text,text,timestamptz,timestamptz,integer,text)',
    'admin_set_org_status(uuid,text,text)',
    'admin_create_invoice(uuid,integer,text,date,date,integer,text)',
    'admin_set_invoice_status(uuid,text)', 'admin_list_invoices()', 'admin_set_platform_admin(text,boolean)']
  loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
