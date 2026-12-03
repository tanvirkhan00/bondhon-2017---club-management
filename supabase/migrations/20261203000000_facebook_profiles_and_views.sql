-- ==============================================================================
-- BONDHON 2017 - MEMBER FACEBOOK PROFILES & SAFE DIRECTORY VIEWS
-- Adds optional facebook_url column to members, exposes it safely in public_members
-- and get_authenticated_member_directory(), and extends update_my_member_profile().
-- ==============================================================================

-- 1. Add facebook_url column to members
alter table public.members
  add column if not exists facebook_url text;

-- 2. Recreate public_members view with facebook_url (retaining strict privacy for DOB, father_name, phone, shares, email)
drop view if exists public.public_members cascade;

create view public.public_members as
select
  id,
  member_code,
  full_name,
  profile_image_url,
  designation,
  blood_group,
  facebook_url,
  status
from public.members
where status = 'active';

comment on view public.public_members is 'Publicly accessible member directory view with sensitive personal and financial details stripped out';
grant select on public.public_members to anon, authenticated;

-- 3. Update Authenticated Member Directory RPC to return facebook_url cleanly
drop function if exists public.get_authenticated_member_directory();
create or replace function public.get_authenticated_member_directory()
returns table (
  id uuid,
  member_code text,
  full_name text,
  profile_image_url text,
  designation text,
  status text,
  blood_group text,
  birth_month int,
  birth_day int,
  phone text,
  facebook_url text
)
language sql
security definer
stable
set search_path = public
as $$
  select
    m.id,
    m.member_code,
    m.full_name,
    m.profile_image_url,
    m.designation,
    m.status,
    m.blood_group,
    case when m.date_of_birth is not null then extract(month from m.date_of_birth)::int else null end as birth_month,
    case when m.date_of_birth is not null then extract(day from m.date_of_birth)::int else null end as birth_day,
    m.phone,
    m.facebook_url
  from public.members m
  where auth.uid() is not null
    and m.status = 'active'
  order by m.member_code asc;
$$;

revoke all on function public.get_authenticated_member_directory() from public;
grant execute on function public.get_authenticated_member_directory() to authenticated;

-- 4. Update self-service member profile RPC to accept optional facebook_url
drop function if exists public.update_my_member_profile(text, date, text, boolean);
drop function if exists public.update_my_member_profile(text, date, text, boolean, text, boolean);

create or replace function public.update_my_member_profile(
  p_phone text default null,
  p_date_of_birth date default null,
  p_blood_group text default null,
  p_clear_dob boolean default false,
  p_facebook_url text default null,
  p_clear_facebook boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
  v_blood text;
  v_fb text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;

  v_blood := nullif(upper(trim(coalesce(p_blood_group, ''))), '');
  if v_blood is not null and v_blood not in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') then
    raise exception 'Invalid blood group value.';
  end if;

  v_fb := nullif(trim(coalesce(p_facebook_url, '')), '');
  if v_fb is not null then
    if length(v_fb) > 260 or v_fb !~* '^https?://([a-z0-9-]+\.)?(facebook|fb)\.com/' then
      raise exception 'Invalid Facebook profile URL.';
    end if;
  end if;

  v_email := lower(trim(coalesce(auth.jwt()->>'email', '')));
  update public.members
  set
    phone = case when p_phone is not null then nullif(trim(p_phone), '') else phone end,
    date_of_birth = case
      when p_clear_dob then null
      when p_date_of_birth is not null then p_date_of_birth
      else date_of_birth
    end,
    blood_group = v_blood,
    facebook_url = case
      when p_clear_facebook then null
      when v_fb is not null then v_fb
      else facebook_url
    end,
    updated_at = timezone('utc'::text, now())
  where auth_user_id = auth.uid()
     or (v_email <> '' and lower(trim(coalesce(email, ''))) = v_email);
end;
$$;

revoke all on function public.update_my_member_profile(text, date, text, boolean, text, boolean) from public;
grant execute on function public.update_my_member_profile(text, date, text, boolean, text, boolean) to authenticated;
