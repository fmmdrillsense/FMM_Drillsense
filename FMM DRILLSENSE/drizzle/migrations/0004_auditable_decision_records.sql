-- Auditable record extensions: preserve context, provenance, uncertainty, abstention and outcome quality.
alter table public.drilling_episodes add column if not exists well_context jsonb not null default '{}'::jsonb;
alter table public.drilling_episodes add column if not exists source_metadata jsonb not null default '{}'::jsonb;
alter table public.engineering_interpretations add column if not exists calculations jsonb not null default '[]'::jsonb;
alter table public.engineering_interpretations add column if not exists uncertainty jsonb not null default '{}'::jsonb;
alter table public.drilling_decisions add column if not exists options jsonb not null default '[]'::jsonb;
alter table public.drilling_decisions add column if not exists uncertainty jsonb not null default '{}'::jsonb;
alter table public.drilling_decisions add column if not exists abstained boolean not null default false;
alter table public.drilling_decisions add column if not exists abstention_reason text;
alter table public.drilling_outcomes add column if not exists npt_hours numeric;
alter table public.drilling_outcomes add column if not exists cost_impact numeric;
alter table public.drilling_outcomes add column if not exists attribution_confidence numeric;
alter table public.evidence_references add column if not exists provenance jsonb not null default '{}'::jsonb;
create table if not exists public.model_evaluations (id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, model_name text not null, model_version text not null, capability text not null, dataset_scope jsonb not null default '{}'::jsonb, split_strategy text not null, metrics jsonb not null default '{}'::jsonb, abstention_rate numeric, evaluated_at timestamptz not null default now(), evaluated_by uuid references auth.users(id) on delete set null, notes text);
create index if not exists model_evaluations_org_capability_idx on public.model_evaluations(organization_id, capability, evaluated_at desc);
alter table public.model_evaluations enable row level security;
create policy "model evaluations org access" on public.model_evaluations for all to authenticated using (public.is_org_member(organization_id)) with check (public.can_write_org(organization_id));
