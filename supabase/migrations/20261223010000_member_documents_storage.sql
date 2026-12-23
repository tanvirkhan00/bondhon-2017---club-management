-- ==============================================================================
-- BONDHON 2017 — MIGRATION: PRIVATE MEMBER DOCUMENTS & FILLED JOIN FORMS STORAGE
-- Date: 2026-12-23
-- Scope: Private storage bucket + RLS-protected metadata table for member PII
--        documents (filled admission forms, NID copies, etc.).
--        Only Admins can upload, edit, or delete. Members can ONLY view their own.
-- ==============================================================================

-- 1. Metadata table for private member documents
create table if not exists public.member_documents (
  id uuid default gen_random_uuid() primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  doc_type text not null default 'join_form'
    check (doc_type in ('join_form', 'join_form_page1', 'join_form_page2', 'nid', 'other')),
  title text not null,
  file_path text not null unique,
  file_name text not null,
  mime_type text not null
    check (mime_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  file_size bigint not null check (file_size > 0 and file_size <= 10485760),
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_member_documents_member_id
  on public.member_documents(member_id, created_at desc);

alter table public.member_documents enable row level security;

-- Helper: true if authenticated user owns the target member row
create or replace function public.is_member_owner(p_member_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.members m
    where m.id = p_member_id
      and (
        m.auth_user_id = auth.uid()
        or (
          public.jwt_verified_email() <> ''
          and lower(trim(coalesce(m.email, ''))) = public.jwt_verified_email()
        )
      )
  );
$$;

revoke all on function public.is_member_owner(uuid) from public;
grant execute on function public.is_member_owner(uuid) to authenticated;

-- Strict least-privilege RLS policies:
--   SELECT: Owner or Admin (members can ONLY view their own documents)
--   INSERT / UPDATE / DELETE: Admin ONLY (members cannot upload, edit, or delete)
drop policy if exists "Owner or admin can view member documents" on public.member_documents;
create policy "Owner or admin can view member documents"
  on public.member_documents for select
  to authenticated
  using (public.is_admin() or public.is_member_owner(member_id));

drop policy if exists "Owner or admin can upload member documents" on public.member_documents;
drop policy if exists "Admin can upload member documents" on public.member_documents;
create policy "Admin can upload member documents"
  on public.member_documents for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admin can update member documents" on public.member_documents;
create policy "Admin can update member documents"
  on public.member_documents for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Owner or admin can delete member documents" on public.member_documents;
drop policy if exists "Admin can delete member documents" on public.member_documents;
create policy "Admin can delete member documents"
  on public.member_documents for delete
  to authenticated
  using (public.is_admin());

-- 2. Private Supabase Storage bucket for member documents (10MB max, PDF + safe images only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'member-documents',
  'member-documents',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage folder convention: <member_id>/<filename>
drop policy if exists "Owner or admin can read member-documents" on storage.objects;
create policy "Owner or admin can read member-documents"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'member-documents'
    and (
      public.is_admin()
      or (
        array_length(storage.foldername(name), 1) >= 1
        and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and public.is_member_owner(((storage.foldername(name))[1])::uuid)
      )
    )
  );

drop policy if exists "Owner or admin can upload member-documents" on storage.objects;
drop policy if exists "Admin can upload member-documents" on storage.objects;
create policy "Admin can upload member-documents"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'member-documents'
    and public.is_admin()
  );

drop policy if exists "Admin can update member-documents" on storage.objects;
create policy "Admin can update member-documents"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'member-documents'
    and public.is_admin()
  )
  with check (
    bucket_id = 'member-documents'
    and public.is_admin()
  );

drop policy if exists "Owner or admin can delete member-documents" on storage.objects;
drop policy if exists "Admin can delete member-documents" on storage.objects;
create policy "Admin can delete member-documents"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'member-documents'
    and public.is_admin()
  );

-- 3. Attach immutable audit trigger if write_audit_log() exists
do $$
begin
  if exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'write_audit_log'
  ) then
    drop trigger if exists trg_audit_member_documents on public.member_documents;
    create trigger trg_audit_member_documents
      after insert or update or delete on public.member_documents
      for each row execute function public.write_audit_log();
  end if;
end $$;
