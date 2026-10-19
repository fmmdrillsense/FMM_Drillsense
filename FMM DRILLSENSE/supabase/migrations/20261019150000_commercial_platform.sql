create table if not exists public.billing_plans (
  code text primary key,
  name text not null,
  description text,
  monthly_price_cents integer not null default 0 check (monthly_price_cents >= 0),
  annual_price_cents integer not null default 0 check (annual_price_cents >= 0),
  seat_limit integer check (seat_limit is null or seat_limit > 0),
  limits jsonb not null default '{}'::jsonb,
  features jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.billing_plans (code, name, description, monthly_price_cents, annual_price_cents, seat_limit, limits, features)
values
  ('pilot', 'Pilot', 'For evaluation and controlled rollout.', 0, 0, 5, '{"wells": 3, "retention_days": 30}'::jsonb, '{"anomaly_triage": true, "decision_learning": true}'::jsonb),
  ('team', 'Team', 'For drilling teams running production workflows.', 149900, 1499000, 25, '{"wells": 25, "retention_days": 365}'::jsonb, '{"anomaly_triage": true, "decision_learning": true, "api_access": true}'::jsonb),
  ('enterprise', 'Enterprise', 'For multi-team and enterprise deployments.', 0, 0, null, '{"wells": null, "retention_days": null}'::jsonb, '{"anomaly_triage": true, "decision_learning": true, "api_access": true, "sso": true, "audit_export": true}'::jsonb)
on conflict (code) do nothing;

alter table public.organizations add column if not exists billing_plan_code text not null default 'pilot' references public.billing_plans(code);
alter table public.organizations add column if not exists billing_email text;
alter table public.organizations add column if not exists billing_status text not null default 'trial' check (billing_status in ('trial','active','past_due','cancelled','paused'));
alter table public.organizations add column if not exists trial_ends_at timestamptz;

create table if not exists public.organization_subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations(id) on delete cascade,
  plan_code text not null references public.billing_plans(code),
  status text not null default 'trial' check (status in ('trial','active','past_due','cancelled','paused')),
  provider text,
  provider_customer_id text,
  provider_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.organization_subscriptions (organization_id, plan_code, status)
select id, billing_plan_code, billing_status from public.organizations
on conflict (organization_id) do nothing;

create table if not exists public.organization_usage (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  metric text not null,
  period_start date not null,
  quantity bigint not null default 0 check (quantity >= 0),
  updated_at timestamptz not null default now(),
  primary key (organization_id, metric, period_start)
);

create table if not exists public.license_entitlements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  entitlement_code text not null,
  status text not null default 'active' check (status in ('active','suspended','expired','revoked')),
  quantity integer not null default 1 check (quantity > 0),
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, entitlement_code)
);

create table if not exists public.platform_audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  organization_id uuid references public.organizations(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('platform_admin','admin'));
$$;

alter table public.billing_plans enable row level security;
alter table public.organization_subscriptions enable row level security;
alter table public.organization_usage enable row level security;
alter table public.license_entitlements enable row level security;
alter table public.platform_audit_events enable row level security;

drop policy if exists billing_plans_read on public.billing_plans;
create policy billing_plans_read on public.billing_plans for select to authenticated using (is_active or public.is_platform_admin());
drop policy if exists billing_plans_admin_write on public.billing_plans;
create policy billing_plans_admin_write on public.billing_plans for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());

drop policy if exists org_subscription_member_read on public.organization_subscriptions;
create policy org_subscription_member_read on public.organization_subscriptions for select to authenticated using (exists (select 1 from public.organization_members m where m.organization_id = organization_subscriptions.organization_id and m.user_id = auth.uid()) or public.is_platform_admin());
drop policy if exists org_subscription_admin_write on public.organization_subscriptions;
create policy org_subscription_admin_write on public.organization_subscriptions for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());

drop policy if exists org_usage_member_read on public.organization_usage;
create policy org_usage_member_read on public.organization_usage for select to authenticated using (exists (select 1 from public.organization_members m where m.organization_id = organization_usage.organization_id and m.user_id = auth.uid()) or public.is_platform_admin());
drop policy if exists org_usage_admin_write on public.organization_usage;
create policy org_usage_admin_write on public.organization_usage for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());

drop policy if exists license_entitlements_member_read on public.license_entitlements;
create policy license_entitlements_member_read on public.license_entitlements for select to authenticated using (exists (select 1 from public.organization_members m where m.organization_id = license_entitlements.organization_id and m.user_id = auth.uid()) or public.is_platform_admin());
drop policy if exists license_entitlements_admin_write on public.license_entitlements;
create policy license_entitlements_admin_write on public.license_entitlements for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());

drop policy if exists platform_audit_admin_read on public.platform_audit_events;
create policy platform_audit_admin_read on public.platform_audit_events for select to authenticated using (public.is_platform_admin());
drop policy if exists platform_audit_admin_insert on public.platform_audit_events;
create policy platform_audit_admin_insert on public.platform_audit_events for insert to authenticated with check (public.is_platform_admin());