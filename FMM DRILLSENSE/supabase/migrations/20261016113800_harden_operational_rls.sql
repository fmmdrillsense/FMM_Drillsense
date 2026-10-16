revoke all on table public.wells, public.alerts, public.drilling_data, public.drilling_optimizations, public.platform_config, public.data_sources, public.api_keys, public.audit_log from anon;
drop policy if exists "wells open" on public.wells;
drop policy if exists "alerts open" on public.alerts;
drop policy if exists "drilling_data open" on public.drilling_data;
drop policy if exists "drilling_optimizations open" on public.drilling_optimizations;
drop policy if exists "platform_config open write" on public.platform_config;
drop policy if exists "platform_config open read" on public.platform_config;
