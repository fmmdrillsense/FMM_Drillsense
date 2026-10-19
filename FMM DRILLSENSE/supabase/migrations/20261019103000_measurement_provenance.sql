create table if not exists public.drilling_measurements_raw (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  well_id uuid,
  source_id text not null,
  observed_at timestamptz,
  received_at timestamptz not null default now(),
  sequence_id text,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.drilling_measurements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  well_id uuid,
  source_id text not null,
  source_channel text not null,
  observed_at timestamptz,
  received_at timestamptz not null default now(),
  sequence_id text,
  value_raw jsonb,
  unit_raw text,
  value_normalized double precision,
  unit_normalized text,
  quality_status text not null check (quality_status in ('valid','missing','stale','suspect','estimated','invalid')),
  quality_flag text,
  mapping_version text not null,
  created_at timestamptz not null default now()
);

alter table public.drilling_measurements_raw enable row level security;
alter table public.drilling_measurements enable row level security;

create index if not exists drilling_measurements_org_time_idx on public.drilling_measurements (organization_id, observed_at desc);
create index if not exists drilling_measurements_source_sequence_idx on public.drilling_measurements (source_id, sequence_id);

create policy "organization members read raw measurements" on public.drilling_measurements_raw for select using (organization_id = public.current_user_organization_id());
create policy "organization members read normalized measurements" on public.drilling_measurements for select using (organization_id = public.current_user_organization_id());
