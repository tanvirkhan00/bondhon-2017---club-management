-- Migration: Include contact phone in authenticated-only member directory RPC
-- Enables direct WhatsApp birthday wishes between authenticated club members
-- while keeping public_members and get_upcoming_birthday_highlights completely free of phone and birth year.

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
  phone text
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
    m.phone
  from public.members m
  where auth.uid() is not null
    and m.status = 'active'
  order by m.member_code asc;
$$;

revoke all on function public.get_authenticated_member_directory() from public;
grant execute on function public.get_authenticated_member_directory() to authenticated;
