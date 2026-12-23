-- ==============================================================================
-- BONDHON 2017 — MIGRATION: SECURITY HARDENING & IMMUTABLE AUDIT LOGS
-- Date: 2026-12-23
-- Scope: Backward-compatible, non-destructive security & data integrity migration.
-- Execute in Supabase SQL Editor. Never drops tables or deletes financial data.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Helper: verified email match for JWT fallback
-- ------------------------------------------------------------------------------
create or replace function public.jwt_verified_email()
returns text
language sql
stable
set search_path = public
as $$
  select case
    when coalesce((auth.jwt()->>'email_verified')::boolean, false)
      and coalesce(auth.jwt()->>'email', '') <> ''
    then lower(trim(auth.jwt()->>'email'))
    else ''
  end;
$$;

revoke all on function public.jwt_verified_email() from public;
grant execute on function public.jwt_verified_email() to authenticated;

-- ------------------------------------------------------------------------------
-- 2. Fix profiles INSERT privilege escalation (must default to 'member')
-- ------------------------------------------------------------------------------
drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id and role = 'member');

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

-- ------------------------------------------------------------------------------
-- 3. Harden handle_new_user() trigger:
--    - NEVER grant 'admin' from a hardcoded email or unverified public signup
--    - NEVER auto-link members by mutable user_metadata.member_code or full_name
--    - Only link by verified email match (email_confirmed_at IS NOT NULL)
--    - Always default new profiles to least-privilege 'member' role
--      (Admins & Executive Viewers must be promoted explicitly via DB/admin SQL)
-- ------------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(coalesce(new.email, '')));
  v_matched_member record;
  v_initial_role text := 'member';
begin
  -- Only link existing member records when the user's email is verified
  if new.email_confirmed_at is not null and v_email <> '' then
    select id, member_code, full_name, designation
    into v_matched_member
    from public.members
    where lower(trim(coalesce(email, ''))) = v_email
      and (auth_user_id is null or auth_user_id = new.id)
    limit 1;

    if found then
      update public.members
      set auth_user_id = new.id
      where id = v_matched_member.id
        and auth_user_id is null;
    end if;
  end if;

  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    left(
      coalesce(
        v_matched_member.full_name,
        nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', '')), ''),
        split_part(coalesce(new.email, 'member'), '@', 1),
        'Club Member'
      ),
      120
    ),
    v_initial_role
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

-- ------------------------------------------------------------------------------
-- 4. Harden is_president_member() and link_my_member_by_auth()
--    Remove mutable user_metadata.member_code hijacking!
-- ------------------------------------------------------------------------------
create or replace function public.is_president_member(
  p_member_code text,
  p_designation text
)
returns boolean
language sql
immutable
set search_path = public
as $$
  select upper(trim(coalesce(p_member_code, ''))) = 'BND-005'
    or (
      lower(coalesce(p_designation, '')) like '%president%'
      and lower(coalesce(p_designation, '')) not like '%vice%'
    )
    or (
      coalesce(p_designation, '') like '%সভাপতি%'
      and coalesce(p_designation, '') not like '%সহ%'
    );
$$;

revoke all on function public.is_president_member(text, text) from public;
grant execute on function public.is_president_member(text, text) to authenticated;

-- Drop first because older migrations defined link_my_member_by_auth() as RETURNS void (fixes ERROR 42P13)
drop function if exists public.link_my_member_by_auth();

create or replace function public.link_my_member_by_auth()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_verified_email text := public.jwt_verified_email();
  v_matched record;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  -- 1. Prefer already-linked member row
  select id, member_code, full_name, designation, auth_user_id
  into v_matched
  from public.members
  where auth_user_id = v_uid
  limit 1;

  -- 2. Only fall back to verified email (NEVER mutable user_metadata.member_code)
  if not found and v_verified_email <> '' then
    select id, member_code, full_name, designation, auth_user_id
    into v_matched
    from public.members
    where lower(trim(coalesce(email, ''))) = v_verified_email
      and (auth_user_id is null or auth_user_id = v_uid)
    limit 1;
  end if;

  if not found then
    return null;
  end if;

  if v_matched.auth_user_id is null then
    update public.members
    set auth_user_id = v_uid
    where id = v_matched.id
      and auth_user_id is null;
  end if;

  -- Sync viewer role only for verified, admin-assigned President member row
  if public.is_president_member(v_matched.member_code, v_matched.designation) then
    update public.profiles
    set role = 'viewer',
        full_name = coalesce(nullif(trim(full_name), ''), v_matched.full_name)
    where id = v_uid
      and role = 'member';
  end if;

  return v_matched.id;
end;
$$;

revoke all on function public.link_my_member_by_auth() from public;
grant execute on function public.link_my_member_by_auth() to authenticated;

-- ------------------------------------------------------------------------------
-- 5. Harden role-checking helpers (explicit search_path & execute grants)
-- ------------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create or replace function public.is_admin_or_viewer()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'viewer')
  );
$$;

revoke all on function public.is_admin_or_viewer() from public;
grant execute on function public.is_admin_or_viewer() to authenticated;

-- ------------------------------------------------------------------------------
-- 6. Tighten RLS on members, monthly_dues, and notifications to require
--    auth_user_id = auth.uid() OR verified email (no unverified JWT email spoofing)
-- ------------------------------------------------------------------------------
drop policy if exists "Members can view own record" on public.members;
create policy "Members can view own record"
  on public.members for select
  to authenticated
  using (
    public.is_admin_or_viewer()
    or auth_user_id = auth.uid()
    or (
      public.jwt_verified_email() <> ''
      and lower(trim(coalesce(email, ''))) = public.jwt_verified_email()
    )
  );

drop policy if exists "Members can view own dues" on public.monthly_dues;
create policy "Members can view own dues"
  on public.monthly_dues for select
  to authenticated
  using (
    public.is_admin_or_viewer()
    or member_id in (
      select id from public.members
      where auth_user_id = auth.uid()
         or (
           public.jwt_verified_email() <> ''
           and lower(trim(coalesce(email, ''))) = public.jwt_verified_email()
         )
    )
  );

drop policy if exists "Users view scoped notifications" on public.notifications;
create policy "Users view scoped notifications"
  on public.notifications for select
  to authenticated
  using (
    (
      public.is_admin_or_viewer()
      and audience in ('admin', 'all_members')
    )
    or audience = 'all_members'
    or (
      audience = 'member'
      and target_member_id in (
        select id from public.members
        where auth_user_id = auth.uid()
           or (
             public.jwt_verified_email() <> ''
             and lower(trim(coalesce(email, ''))) = public.jwt_verified_email()
           )
      )
    )
  );

-- ------------------------------------------------------------------------------
-- 7. Remove facebook_url from anonymous public_members view
--    (Keep facebook_url accessible ONLY inside get_authenticated_member_directory)
-- ------------------------------------------------------------------------------
drop view if exists public.public_members;
create view public.public_members as
  select
    id,
    member_code,
    full_name,
    profile_image_url,
    designation,
    blood_group,
    status
  from public.members
  where status = 'active'
  order by member_code asc;

grant select on public.public_members to anon, authenticated;

-- ------------------------------------------------------------------------------
-- 8. Protect financial history: change monthly_dues.member_id FK
--    from ON DELETE CASCADE -> ON DELETE RESTRICT
--    AND enforce unique partial index on non-empty receipt_number
-- ------------------------------------------------------------------------------
do $$
declare
  v_conname text;
begin
  select c.conname into v_conname
  from pg_constraint c
  join pg_class t on t.oid = c.conrelid
  join pg_namespace n on n.oid = t.relnamespace
  join pg_attribute a on a.attrelid = t.oid and a.attnum = any(c.conkey)
  where n.nspname = 'public'
    and t.relname = 'monthly_dues'
    and c.contype = 'f'
    and a.attname = 'member_id'
  limit 1;

  if v_conname is not null then
    execute format('alter table public.monthly_dues drop constraint %I', v_conname);
  end if;

  alter table public.monthly_dues
    add constraint monthly_dues_member_id_fkey
    foreign key (member_id) references public.members(id) on delete restrict;
exception
  when others then
    raise notice 'Skipped monthly_dues FK update: %', sqlerrm;
end $$;

create unique index if not exists idx_monthly_dues_unique_receipt_number
  on public.monthly_dues(receipt_number)
  where receipt_number is not null and btrim(receipt_number) <> '';

-- ------------------------------------------------------------------------------
-- 9. Harden SECURITY DEFINER RPCs with validation & explicit grants
-- ------------------------------------------------------------------------------
-- Drop legacy (smallint, smallint) overload (which returned json) and any existing integer signature
-- so only the validated RPC remains and re-runs stay idempotent.
drop function if exists public.generate_dues_for_month(smallint, smallint);
drop function if exists public.generate_dues_for_month(integer, integer);

create or replace function public.generate_dues_for_month(p_month integer, p_year integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
  v_period_end date;
begin
  if not public.is_admin() then
    raise exception 'Unauthorized: Only Admins can generate monthly dues.';
  end if;

  if p_month < 1 or p_month > 12 then
    raise exception 'Invalid month: must be between 1 and 12.';
  end if;

  if p_year < 2017 or p_year > 2100 then
    raise exception 'Invalid year: must be between 2017 and 2100.';
  end if;

  v_period_end := (make_date(p_year, p_month, 1) + interval '1 month - 1 day')::date;

  insert into public.monthly_dues (
    member_id, month, year, amount_due, amount_paid, status, recorded_by
  )
  select
    m.id, p_month::smallint, p_year::smallint, coalesce(m.monthly_contribution, greatest(1, coalesce(m.shares_count, 1)) * 500), 0, 'unpaid', auth.uid()
  from public.members m
  where m.status = 'active'
    and coalesce(m.join_date, '2024-04-01'::date) <= v_period_end
  on conflict (member_id, month, year) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.generate_dues_for_month(integer, integer) from public;
grant execute on function public.generate_dues_for_month(integer, integer) to authenticated;

create or replace function public.log_member_activity(
  p_member_id uuid default null,
  p_member_code text default null,
  p_member_name text default null,
  p_event_type text default 'member_login',
  p_title text default 'সদস্য পোর্টালে লগইন',
  p_message text default '',
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_verified_email text := public.jwt_verified_email();
  v_member record;
  v_resolved_member_id uuid := null;
  v_resolved_code text := left(nullif(trim(coalesce(p_member_code, '')), ''), 24);
  v_resolved_name text := left(coalesce(nullif(trim(coalesce(p_member_name, '')), ''), 'Club Member'), 120);
  v_notif_id uuid;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  if p_event_type not in ('member_login', 'member_logout', 'password_changed', 'profile_updated', 'payment_notice') then
    raise exception 'Invalid activity event type.';
  end if;

  -- Prevent flooding: simple 10-second cap per user per event type
  if exists (
    select 1 from public.notifications
    where actor_user_id = v_uid
      and event_type = p_event_type
      and created_at > now() - interval '10 seconds'
  ) then
    return null;
  end if;

  select id, member_code, full_name, auth_user_id
  into v_member
  from public.members
  where auth_user_id = v_uid
     or (v_verified_email <> '' and lower(trim(coalesce(email, ''))) = v_verified_email)
  order by case when auth_user_id = v_uid then 0 else 1 end
  limit 1;

  if found then
    v_resolved_member_id := v_member.id;
    v_resolved_code := v_member.member_code;
    v_resolved_name := coalesce(nullif(trim(coalesce(v_member.full_name, '')), ''), v_resolved_name);
  end if;

  insert into public.notifications (
    actor_user_id,
    member_id,
    member_code,
    member_name,
    audience,
    event_type,
    title,
    message,
    metadata,
    is_read
  ) values (
    v_uid,
    v_resolved_member_id,
    v_resolved_code,
    v_resolved_name,
    'admin',
    p_event_type,
    left(coalesce(nullif(trim(coalesce(p_title, '')), ''), 'Member Activity'), 160),
    left(coalesce(nullif(trim(coalesce(p_message, '')), ''), v_resolved_name || ' performed ' || p_event_type), 600),
    case when jsonb_typeof(coalesce(p_metadata, '{}'::jsonb)) = 'object' then coalesce(p_metadata, '{}'::jsonb) else '{}'::jsonb end,
    false
  )
  returning id into v_notif_id;

  return v_notif_id;
end;
$$;

revoke all on function public.log_member_activity(uuid, text, text, text, text, text, jsonb) from public;
grant execute on function public.log_member_activity(uuid, text, text, text, text, text, jsonb) to authenticated;

-- ------------------------------------------------------------------------------
-- 10. Storage Bucket File Size & MIME Restrictions (defense-in-depth)
-- ------------------------------------------------------------------------------
update storage.buckets
set
  file_size_limit = 3145728,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
where id = 'member-avatars';

update storage.buckets
set
  file_size_limit = 4194304,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
where id = 'project-images';

-- ------------------------------------------------------------------------------
-- 11. Immutable Audit Log Table & Automatic Database Triggers
-- ------------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid default gen_random_uuid() primary key,
  actor_user_id uuid,
  actor_email text,
  actor_role text,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE', 'INVITE', 'ROLE_CHANGE', 'SECURITY')),
  entity_type text not null,
  entity_id text,
  summary text not null,
  old_values jsonb,
  new_values jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_audit_logs_created_at on public.audit_logs(created_at desc);
create index if not exists idx_audit_logs_entity_type on public.audit_logs(entity_type);
create index if not exists idx_audit_logs_actor on public.audit_logs(actor_user_id);

alter table public.audit_logs enable row level security;

-- Read-only for Admin & Executive Viewer; NO UPDATE or DELETE policies (immutable!)
drop policy if exists "Admin and viewer can read audit logs" on public.audit_logs;
create policy "Admin and viewer can read audit logs"
  on public.audit_logs for select
  to authenticated
  using (public.is_admin_or_viewer());

create or replace function public.write_audit_log()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := nullif(trim(coalesce(auth.jwt()->>'email', '')), '');
  v_role text;
  v_action text := tg_op;
  v_entity_id text;
  v_old jsonb := null;
  v_new jsonb := null;
  v_summary text;
begin
  if v_uid is not null then
    select role into v_role from public.profiles where id = v_uid;
  end if;

  if tg_op = 'INSERT' then
    v_new := to_jsonb(new);
    v_entity_id := coalesce(v_new->>'id', '');
    v_summary := tg_table_name || ' record created (' || v_entity_id || ')';
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    v_entity_id := coalesce(v_new->>'id', v_old->>'id', '');
    if tg_table_name = 'profiles' and (v_old->>'role') is distinct from (v_new->>'role') then
      v_action := 'ROLE_CHANGE';
      v_summary := 'Role changed from ' || coalesce(v_old->>'role', 'unknown') || ' to ' || coalesce(v_new->>'role', 'unknown');
    else
      v_summary := tg_table_name || ' record updated (' || v_entity_id || ')';
    end if;
  elsif tg_op = 'DELETE' then
    v_old := to_jsonb(old);
    v_entity_id := coalesce(v_old->>'id', '');
    v_summary := tg_table_name || ' record deleted (' || v_entity_id || ')';
  end if;

  insert into public.audit_logs (
    actor_user_id,
    actor_email,
    actor_role,
    action,
    entity_type,
    entity_id,
    summary,
    old_values,
    new_values
  ) values (
    v_uid,
    v_email,
    coalesce(v_role, 'system'),
    v_action,
    tg_table_name,
    v_entity_id,
    left(v_summary, 300),
    v_old,
    v_new
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function public.write_audit_log() from public;

-- Attach immutable audit triggers on critical financial & access tables
drop trigger if exists trg_audit_profiles on public.profiles;
create trigger trg_audit_profiles
  after update or delete on public.profiles
  for each row execute function public.write_audit_log();

drop trigger if exists trg_audit_members on public.members;
create trigger trg_audit_members
  after insert or update or delete on public.members
  for each row execute function public.write_audit_log();

drop trigger if exists trg_audit_monthly_dues on public.monthly_dues;
create trigger trg_audit_monthly_dues
  after insert or update or delete on public.monthly_dues
  for each row execute function public.write_audit_log();

drop trigger if exists trg_audit_bank_deposits on public.bank_deposits;
create trigger trg_audit_bank_deposits
  after insert or update or delete on public.bank_deposits
  for each row execute function public.write_audit_log();

drop trigger if exists trg_audit_club_expenses on public.club_expenses;
create trigger trg_audit_club_expenses
  after insert or update or delete on public.club_expenses
  for each row execute function public.write_audit_log();

drop trigger if exists trg_audit_club_projects on public.club_projects;
create trigger trg_audit_club_projects
  after insert or update or delete on public.club_projects
  for each row execute function public.write_audit_log();

drop trigger if exists trg_audit_announcements on public.announcements;
create trigger trg_audit_announcements
  after insert or update or delete on public.announcements
  for each row execute function public.write_audit_log();
