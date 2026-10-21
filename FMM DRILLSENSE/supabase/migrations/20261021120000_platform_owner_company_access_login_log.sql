-- FMM DrillSense: platform-owner lockdown, company access codes, permanent login log.
-- STATUS: NOT YET APPLIED to the live project. Awaiting the owner's approval, because it takes effect
-- immediately (company admins lose access to /admin and can no longer edit their own billing columns).

-- ---------------------------------------------------------------------------
-- 1. Platform owner = an explicit allow-list, NOT a profile role.
--    Before this change every company creator had profiles.role = 'admin', and
--    is_platform_admin() accepted that role, so any customer could open the owner console.
-- ---------------------------------------------------------------------------
create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from anon, authenticated;

insert into public.platform_admins (user_id, email)
select id, email from auth.users
where lower(email) = 'fmmdrillsense@gmail.com' and email_confirmed_at is not null
on conflict (user_id) do nothing;

create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- 2. Customers must not be able to change their own billing state.
--    Previously "org admins update" allowed UPDATE on every organizations column
--    (billing_plan_code, billing_status, trial_ends_at...). Payment changes now go
--    only through the platform-admin RPCs below.
-- ---------------------------------------------------------------------------
revoke update on public.organizations from authenticated;
grant update (name) on public.organizations to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Company access codes (bcrypt hashed, never readable by clients)
-- ---------------------------------------------------------------------------
create table if not exists public.company_access_codes (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  code_hash text not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.company_access_codes enable row level security;
revoke all on public.company_access_codes from anon, authenticated;

create or replace function public.set_company_access_code(_org uuid, _code text)
returns void language plpgsql security definer set search_path = public as $$
declare _clean text := trim(coalesce(_code, ''));
begin
  if not (public.is_platform_admin() or exists (select 1 from public.organization_members where organization_id = _org and user_id = auth.uid() and role = 'owner')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(_clean) < 6 or char_length(_clean) > 64 then
    raise exception 'Access code must be 6 to 64 characters' using errcode = 'P0001';
  end if;
  insert into public.company_access_codes (organization_id, code_hash, updated_by)
  values (_org, extensions.crypt(_clean, extensions.gen_salt('bf')), auth.uid())
  on conflict (organization_id) do update set code_hash = excluded.code_hash, updated_at = now(), updated_by = auth.uid();
  insert into public.platform_audit_events (actor_user_id, organization_id, action, target_type, target_id, metadata)
  values (auth.uid(), _org, 'org.access_code_changed', 'organization', _org::text, '{}'::jsonb);
end $$;

create or replace function public.company_access_status(_org uuid)
returns table (has_code boolean, updated_at timestamptz) language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.is_platform_admin() or public.is_org_admin(_org)) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select (c.organization_id is not null), c.updated_at from (select 1) x left join public.company_access_codes c on c.organization_id = _org;
end $$;

-- Server-only helpers used by the company-auth edge function (service role)
create or replace function public.verify_company_access(_org uuid, _code text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.company_access_codes c where c.organization_id = _org and c.code_hash = extensions.crypt(coalesce(_code, ''), c.code_hash));
$$;

create or replace function public.find_company_for_login(_name text, _email text)
returns table (id uuid, name text, billing_email text, billing_status text, trial_ends_at timestamptz)
language sql stable security definer set search_path = public as $$
  select o.id, o.name, o.billing_email, o.billing_status, o.trial_ends_at
  from public.organizations o
  where not o.is_default
    and lower(trim(o.billing_email)) = lower(trim(_email))
    and regexp_replace(lower(trim(o.name)), '\s+', ' ', 'g') = regexp_replace(lower(trim(_name)), '\s+', ' ', 'g')
  order by o.created_date limit 1;
$$;

-- ---------------------------------------------------------------------------
-- 4. Sign-up trigger: server-created staff accounts, access code hashing
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare _default uuid; _has_members boolean; _org uuid; _company text; _name text; _slug text; _invite record; _code text; _worker uuid;
begin
  _name := coalesce(nullif(new.raw_user_meta_data->>'full_name',''), new.email);

  -- Staff accounts are created only by the company-auth edge function. app_metadata can never be set by public sign-up.
  begin _worker := nullif(new.raw_app_meta_data->>'worker_org','')::uuid; exception when others then _worker := null; end;
  if _worker is not null and exists (select 1 from public.organizations where id = _worker) then
    insert into public.profiles(id,email,full_name,role,default_org_id) values (new.id,new.email,_name,'user',_worker) on conflict (id) do nothing;
    insert into public.organization_members(organization_id,user_id,role) values (_worker,new.id,'engineer') on conflict do nothing;
    return new;
  end if;

  select id into _default from public.organizations where is_default limit 1;
  if _default is null then
    insert into public.organizations(name,slug,is_default,billing_plan_code,billing_status) values ('FMM DrillSense','fmm-drillsense',true,'enterprise','active') returning id into _default;
    insert into public.platform_config(organization_id) values (_default);
  end if;
  select exists(select 1 from public.organization_members where organization_id=_default) into _has_members;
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

  -- The company's unique access code arrives in sign-up metadata. Keep only its hash, then scrub the plaintext.
  _code := nullif(trim(new.raw_user_meta_data->>'access_code'),'');
  if _code is not null and char_length(_code) >= 6 then
    begin
      insert into public.company_access_codes(organization_id, code_hash, updated_by) values (_org, extensions.crypt(_code, extensions.gen_salt('bf')), new.id);
    exception when others then null; end;
  end if;
  if new.raw_user_meta_data ? 'access_code' then
    begin update auth.users set raw_user_meta_data = raw_user_meta_data - 'access_code' where id = new.id; exception when others then null; end;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Permanent login log (append-only) and brute-force tracking
-- ---------------------------------------------------------------------------
create table if not exists public.company_login_log (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  user_id uuid,
  session_id uuid,
  full_name text not null,
  job_role text not null,
  company_name text not null,
  company_email text,
  login_method text not null check (login_method in ('password','google','access_code')),
  ip_address text,
  user_agent text,
  email_status text not null default 'pending' check (email_status in ('pending','sent','failed','skipped')),
  logged_at timestamptz not null default now()
);
create unique index if not exists company_login_log_session_uidx on public.company_login_log(session_id) where session_id is not null;
create index if not exists company_login_log_org_time_idx on public.company_login_log(organization_id, logged_at desc);

alter table public.company_login_log enable row level security;
revoke all on public.company_login_log from anon, authenticated;
grant select on public.company_login_log to authenticated;
drop policy if exists login_log_read on public.company_login_log;
create policy login_log_read on public.company_login_log for select to authenticated
  using (public.is_org_admin(organization_id) or public.is_platform_admin());

-- Nobody (including the service role and the platform owner) can edit or delete history.
-- The only permitted change is the one-time email delivery status, pending -> sent/failed/skipped.
create or replace function public.tg_company_login_log_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE'
     and old.email_status = 'pending'
     and new.email_status in ('sent','failed','skipped')
     and (to_jsonb(new) - 'email_status') = (to_jsonb(old) - 'email_status') then
    return new;
  end if;
  raise exception 'company_login_log is permanent: % is not allowed', tg_op using errcode = '42501';
end $$;
drop trigger if exists tg_company_login_log_rows on public.company_login_log;
create trigger tg_company_login_log_rows before update or delete on public.company_login_log for each row execute function public.tg_company_login_log_guard();
drop trigger if exists tg_company_login_log_truncate on public.company_login_log;
create trigger tg_company_login_log_truncate before truncate on public.company_login_log for each statement execute function public.tg_company_login_log_guard();

create table if not exists public.login_attempts (
  id bigint generated always as identity primary key,
  attempt_key text not null,
  ip text,
  ok boolean not null default false,
  attempted_at timestamptz not null default now()
);
create index if not exists login_attempts_key_time_idx on public.login_attempts(attempt_key, attempted_at desc);
alter table public.login_attempts enable row level security;
revoke all on public.login_attempts from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Owner console RPCs: customer list with activity, manual payments
-- ---------------------------------------------------------------------------
drop function if exists public.admin_list_organizations();
create function public.admin_list_organizations()
returns table (id uuid, name text, slug text, plan_code text, status text, trial_ends_at timestamptz, created_date timestamptz,
               members bigint, wells bigint, monthly_cents integer, company_email text, has_access_code boolean, last_login_at timestamptz, logins_30d bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select o.id, o.name, o.slug, o.billing_plan_code, o.billing_status, o.trial_ends_at, o.created_date,
    (select count(*) from organization_members m where m.organization_id = o.id),
    (select count(*) from wells w where w.organization_id = o.id),
    coalesce(bp.monthly_price_cents, 0),
    o.billing_email,
    exists (select 1 from company_access_codes c where c.organization_id = o.id),
    (select max(l.logged_at) from company_login_log l where l.organization_id = o.id),
    (select count(*) from company_login_log l where l.organization_id = o.id and l.logged_at > now() - interval '30 days')
  from organizations o left join billing_plans bp on bp.code = o.billing_plan_code
  where not o.is_default
  order by o.created_date desc;
end $$;

create or replace function public.admin_record_payment(_org uuid, _amount_cents integer, _reference text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if _amount_cents is null or _amount_cents <= 0 then raise exception 'amount must be positive' using errcode = 'P0001'; end if;
  insert into public.billing_events (organization_id, provider, provider_event_id, event_type, payload, processed_at)
  values (_org, 'manual', gen_random_uuid()::text, 'payment.recorded', jsonb_build_object('amount_cents', _amount_cents, 'reference', left(coalesce(_reference, ''), 200), 'recorded_by', auth.uid()), now());
  update public.organizations set billing_status = 'active', updated_at = now() where id = _org and billing_status <> 'active';
  insert into public.platform_audit_events (actor_user_id, organization_id, action, target_type, target_id, metadata)
  values (auth.uid(), _org, 'org.payment_recorded', 'organization', _org::text, jsonb_build_object('amount_cents', _amount_cents, 'reference', left(coalesce(_reference, ''), 200)));
end $$;

-- ---------------------------------------------------------------------------
-- 7. Function privileges: nothing here is callable by logged-out visitors
-- ---------------------------------------------------------------------------
revoke execute on function public.set_company_access_code(uuid, text) from public, anon;
revoke execute on function public.company_access_status(uuid) from public, anon;
revoke execute on function public.admin_list_organizations() from public, anon;
revoke execute on function public.admin_record_payment(uuid, integer, text) from public, anon;
grant execute on function public.set_company_access_code(uuid, text) to authenticated;
grant execute on function public.company_access_status(uuid) to authenticated;
grant execute on function public.admin_list_organizations() to authenticated;
grant execute on function public.admin_record_payment(uuid, integer, text) to authenticated;

revoke execute on function public.verify_company_access(uuid, text) from public, anon, authenticated;
revoke execute on function public.find_company_for_login(text, text) from public, anon, authenticated;
grant execute on function public.verify_company_access(uuid, text) to service_role;
grant execute on function public.find_company_for_login(text, text) to service_role;
