-- Offline-capable connector and recovery model.
alter table public.data_sources add column if not exists connectivity_mode text not null default 'online';
alter table public.data_sources add column if not exists last_seen_at timestamptz;
alter table public.data_sources add column if not exists last_success_at timestamptz;
alter table public.data_sources add column if not exists last_error_at timestamptz;
alter table public.data_sources add column if not exists recovery_state text not null default 'healthy';
alter table public.data_sources add column if not exists recovery_metadata jsonb not null default '{}'::jsonb;
create table if not exists public.ingestion_batches (id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, data_source_id uuid references public.data_sources(id) on delete set null, batch_key text not null, source_sequence bigint, source_started_at timestamptz, source_ended_at timestamptz, received_at timestamptz not null default now(), replayed_at timestamptz, record_count integer not null default 0, accepted_count integer not null default 0, rejected_count integer not null default 0, status text not null default 'received', error text, metadata jsonb not null default '{}'::jsonb, unique (organization_id, batch_key));
create index if not exists ingestion_batches_source_time_idx on public.ingestion_batches(data_source_id, received_at desc);
create index if not exists ingestion_batches_org_status_idx on public.ingestion_batches(organization_id, status, received_at desc);
create table if not exists public.ingestion_checkpoints (id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, data_source_id uuid not null references public.data_sources(id) on delete cascade, stream_key text not null default 'default', last_source_sequence bigint, last_source_timestamp timestamptz, last_batch_id uuid references public.ingestion_batches(id) on delete set null, updated_at timestamptz not null default now(), unique (organization_id, data_source_id, stream_key));
create index if not exists ingestion_checkpoints_source_idx on public.ingestion_checkpoints(data_source_id, updated_at desc);
create table if not exists public.connector_events (id bigint generated always as identity primary key, organization_id uuid not null references public.organizations(id) on delete cascade, data_source_id uuid references public.data_sources(id) on delete set null, event_type text not null, occurred_at timestamptz not null default now(), details jsonb not null default '{}'::jsonb);
create index if not exists connector_events_source_time_idx on public.connector_events(data_source_id, occurred_at desc);
alter table public.ingestion_batches enable row level security; alter table public.ingestion_checkpoints enable row level security; alter table public.connector_events enable row level security;
create policy "ingestion batches org access" on public.ingestion_batches for all to authenticated using (public.is_org_member(organization_id)) with check (public.can_write_org(organization_id));
create policy "ingestion checkpoints org access" on public.ingestion_checkpoints for all to authenticated using (public.is_org_member(organization_id)) with check (public.can_write_org(organization_id));
create policy "connector events org access" on public.connector_events for all to authenticated using (public.is_org_member(organization_id)) with check (public.can_write_org(organization_id));
