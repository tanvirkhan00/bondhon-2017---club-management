-- Bondhon 2017 Club Management System
-- Migration: Strict Audience Isolation + Guaranteed Member Activity Logging RPC + Realtime Notifications
-- Fixes:
--   1. Non-admin member login/activity alerts no longer fail RLS `INSERT ... RETURNING *` via `log_member_activity(...)` RPC.
--   2. Strict SELECT isolation: regular members only read broadcasts (`all_members`) and their own `target_member_id` notices; Admins/Viewers read `admin` + `all_members`.
--   3. Enables Realtime on `public.notifications` & `public.announcements` safely.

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
             coalesce(auth.jwt()->>'email', '') <> ''
             and lower(trim(coalesce(email, ''))) = lower(trim(auth.jwt()->>'email'))
           )
      )
    )
  );

drop policy if exists "Admins update notifications" on public.notifications;
create policy "Admins update notifications"
  on public.notifications for update
  to authenticated
  using (public.is_admin() and audience = 'admin');

-- Guaranteed Security-Definer RPC for logging authenticated member activity to Admin Console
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
  v_email text := lower(trim(coalesce(auth.jwt()->>'email', '')));
  v_member record;
  v_resolved_member_id uuid := null;
  v_resolved_code text := nullif(trim(coalesce(p_member_code, '')), '');
  v_resolved_name text := coalesce(nullif(trim(coalesce(p_member_name, '')), ''), 'Club Member');
  v_notif_id uuid;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  if p_event_type not in ('member_login', 'member_logout', 'password_changed', 'profile_updated', 'payment_notice') then
    raise exception 'Invalid activity event type.';
  end if;

  select id, member_code, full_name, auth_user_id
  into v_member
  from public.members
  where auth_user_id = v_uid
     or (v_email <> '' and lower(trim(coalesce(email, ''))) = v_email)
  order by
    case
      when auth_user_id = v_uid then 0
      else 1
    end
  limit 1;

  if found then
    v_resolved_member_id := v_member.id;
    v_resolved_code := coalesce(v_resolved_code, v_member.member_code);
    v_resolved_name := coalesce(nullif(trim(coalesce(v_member.full_name, '')), ''), v_resolved_name);

    if v_member.auth_user_id is null then
      update public.members
      set auth_user_id = v_uid
      where id = v_member.id
        and auth_user_id is null;
    end if;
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
    coalesce(nullif(trim(coalesce(p_title, '')), ''), 'Member Activity'),
    coalesce(nullif(trim(coalesce(p_message, '')), ''), v_resolved_name || ' performed ' || p_event_type),
    coalesce(p_metadata, '{}'::jsonb),
    false
  )
  returning id into v_notif_id;

  return v_notif_id;
end;
$$;

revoke all on function public.log_member_activity(uuid, text, text, text, text, text, jsonb) from public;
grant execute on function public.log_member_activity(uuid, text, text, text, text, text, jsonb) to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object or undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.announcements;
exception when duplicate_object or undefined_object then null;
end $$;
