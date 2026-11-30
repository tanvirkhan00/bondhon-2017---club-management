-- Bondhon 2017 Club Management System
-- Migration: Strict Audience Isolation for Notifications RLS
-- Ensures:
--   1. Admin alerts (`audience = 'admin'`) are visible ONLY in Admin Console (never leaked to regular members via `actor_user_id`).
--   2. Personal member receipts & due notices (`audience = 'member'`) are visible ONLY to the targeted member (`target_member_id`).
--   3. Club-wide broadcasts (`audience = 'all_members'`) remain visible to all authenticated users.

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
