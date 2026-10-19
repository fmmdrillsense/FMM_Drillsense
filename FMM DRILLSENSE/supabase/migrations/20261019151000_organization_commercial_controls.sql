create table if not exists public.billing_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  provider text not null,
  provider_event_id text not null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  unique(provider, provider_event_id)
);

create or replace function public.current_user_org_ids()
returns setof uuid language sql stable security definer set search_path = public
as $$ select organization_id from public.organization_members where user_id = auth.uid(); $$;

create or replace function public.current_user_org_id()
returns uuid language sql stable security definer set search_path = public
as $$ select coalesce((select default_org_id from public.profiles where id = auth.uid()), (select organization_id from public.organization_members where user_id = auth.uid() order by created_date limit 1)); $$;

create or replace function public.has_org_role(target_org uuid, allowed_roles text[])
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.organization_members where organization_id = target_org and user_id = auth.uid() and role = any(allowed_roles)) or public.is_platform_admin(); $$;

create or replace function public.consume_org_usage(target_org uuid, metric_name text, amount bigint default 1)
returns boolean language plpgsql security definer set search_path = public
as $$
declare plan_limit bigint; current_quantity bigint;
begin
  if not public.has_org_role(target_org, array['owner','admin']) and not public.is_platform_admin() then return false; end if;
  select (bp.limits ->> metric_name)::bigint into plan_limit from public.organizations o join public.billing_plans bp on bp.code=o.billing_plan_code where o.id=target_org;
  select quantity into current_quantity from public.organization_usage where organization_id=target_org and metric=metric_name and period_start=date_trunc('month', current_date)::date;
  if plan_limit is not null and coalesce(current_quantity,0)+amount > plan_limit then return false; end if;
  insert into public.organization_usage(organization_id,metric,period_start,quantity,updated_at) values(target_org,metric_name,date_trunc('month', current_date)::date,amount,now()) on conflict (organization_id,metric,period_start) do update set quantity=public.organization_usage.quantity+excluded.quantity, updated_at=now();
  return true;
end; $$;

create or replace function public.has_entitlement(target_org uuid, entitlement text)
returns boolean language sql stable security definer set search_path = public
as $$ select public.is_platform_admin() or exists (select 1 from public.license_entitlements where organization_id=target_org and entitlement_code=entitlement and status='active' and starts_at <= now() and (expires_at is null or expires_at > now())); $$;

alter table public.billing_events enable row level security;
drop policy if exists billing_events_admin on public.billing_events;
create policy billing_events_admin on public.billing_events for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());
