alter table if exists public.alerts add column if not exists detection_level text;
create index if not exists alerts_detection_level_idx on public.alerts(detection_level, created_date desc);
