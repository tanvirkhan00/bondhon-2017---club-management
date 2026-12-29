-- ==============================================================================
-- BONDHON 2017 — MIGRATION: MEMBER ADMISSION/SHARE-INCREASE FEES & CLUB CONFIG
-- 1. Adds `public.member_fees` to record ৳250 new member / share increase charges
--    as equal-split club profit (NOT principal savings of the paying member).
-- 2. Adds `public.club_config` to sync dynamic join form fields, rules, and
--    committee leadership across devices.
-- 3. Updates `public.get_public_club_highlights()` to include `totalAdmissionFees`,
--    `totalCashAdmissionFees`, `totalBankAdmissionFees`, `totalActiveMembers`,
--    and `event_type = 'admission_fee'` inside `datedPoolEvents`.
-- ==============================================================================

create table if not exists public.member_fees (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references public.members(id) on delete set null,
  member_code text,
  member_name text,
  fee_type text not null check (fee_type in ('new_member', 'share_increase')),
  shares_added integer not null default 1 check (shares_added >= 1),
  amount numeric(12,2) not null check (amount > 0),
  fee_date date not null default current_date,
  payment_destination text not null default 'cash' check (payment_destination in ('cash', 'bank')),
  notes text,
  recorded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_member_fees_member_id on public.member_fees(member_id);
create index if not exists idx_member_fees_fee_date on public.member_fees(fee_date);

alter table public.member_fees enable row level security;

drop policy if exists "member_fees_select_admin_or_viewer" on public.member_fees;
create policy "member_fees_select_admin_or_viewer"
  on public.member_fees for select
  to authenticated
  using (public.is_admin_or_viewer());

drop policy if exists "member_fees_insert_admin" on public.member_fees;
create policy "member_fees_insert_admin"
  on public.member_fees for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "member_fees_update_admin" on public.member_fees;
create policy "member_fees_update_admin"
  on public.member_fees for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "member_fees_delete_admin" on public.member_fees;
create policy "member_fees_delete_admin"
  on public.member_fees for delete
  to authenticated
  using (public.is_admin());

-- Attach audit trigger safely if write_audit_log() exists
do $$
begin
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'write_audit_log'
  ) then
    drop trigger if exists trg_audit_member_fees on public.member_fees;
    create trigger trg_audit_member_fees
      after insert or update or delete on public.member_fees
      for each row execute function public.write_audit_log();
  end if;
end $$;

-- ==============================================================================
-- DYNAMIC CLUB CONFIG (Join Form Fields, Constitution Rules, Leadership)
-- ==============================================================================

create table if not exists public.club_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

alter table public.club_config enable row level security;

drop policy if exists "club_config_select_public" on public.club_config;
create policy "club_config_select_public"
  on public.club_config for select
  to anon, authenticated
  using (true);

drop policy if exists "club_config_insert_admin" on public.club_config;
create policy "club_config_insert_admin"
  on public.club_config for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "club_config_update_admin" on public.club_config;
create policy "club_config_update_admin"
  on public.club_config for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "club_config_delete_admin" on public.club_config;
create policy "club_config_delete_admin"
  on public.club_config for delete
  to authenticated
  using (public.is_admin());

-- ==============================================================================
-- UPDATED PUBLIC CLUB HIGHLIGHTS RPC (Includes ৳250 Admission/Share-Increase Fees)
-- ==============================================================================

create or replace function public.get_public_club_highlights()
returns json
language sql
security definer
stable
set search_path = public
as $$
  with totals as (
    select
      coalesce(sum(amount_paid), 0) as total_principal_collected,
      coalesce(sum(coalesce(fine_paid, 0)), 0) as total_fine_collected
    from public.monthly_dues
  ),
  member_agg as (
    select
      count(*)::int as total_active_members,
      coalesce(sum(shares_count), 0)::int as total_active_shares
    from public.members
    where status = 'active'
  ),
  member_cohorts as (
    select
      id,
      shares_count,
      coalesce(join_date, '2024-04-01')::date as join_date,
      status
    from public.members
    where status = 'active'
  ),
  fee_tot as (
    select
      coalesce(sum(amount), 0) as total_admission_fees,
      coalesce(sum(amount) filter (where payment_destination = 'cash'), 0) as total_cash_admission_fees,
      coalesce(sum(amount) filter (where payment_destination = 'bank'), 0) as total_bank_admission_fees
    from public.member_fees
  ),
  dated_events as (
    select
      'fine'::text as event_type,
      coalesce(
        d.fine_paid_at::date,
        d.paid_at::date,
        make_date(d.year, greatest(1, least(12, d.month)), 28)
      )::text as event_date,
      sum(coalesce(d.fine_paid, 0)) as amount
    from public.monthly_dues d
    where coalesce(d.fine_paid, 0) > 0
    group by 2

    union all

    select
      case when b.entry_type = 'interest' then 'interest' else 'charge' end as event_type,
      coalesce(b.deposited_at, current_date)::text as event_date,
      sum(coalesce(b.amount, 0)) as amount
    from public.bank_deposits b
    where b.entry_type in ('interest', 'charge')
      and coalesce(b.amount, 0) > 0
    group by 1, 2

    union all

    select
      'expense'::text as event_type,
      coalesce(e.expense_date, current_date)::text as event_date,
      sum(coalesce(e.amount, 0)) as amount
    from public.club_expenses e
    where coalesce(e.amount, 0) > 0
    group by 2

    union all

    select
      'admission_fee'::text as event_type,
      coalesce(f.fee_date, current_date)::text as event_date,
      sum(coalesce(f.amount, 0)) as amount
    from public.member_fees f
    where coalesce(f.amount, 0) > 0
    group by 2
  ),
  bank_tot as (
    select
      coalesce(sum(amount) filter (where coalesce(entry_type, 'deposit') = 'deposit'), 0) as total_bank_deposited,
      coalesce(sum(amount) filter (where entry_type = 'interest'), 0) as total_bank_interest,
      coalesce(sum(amount) filter (where entry_type = 'charge'), 0) as total_bank_charges,
      coalesce(sum(amount) filter (where entry_type = 'withdrawal'), 0) as total_bank_withdrawals
    from public.bank_deposits
  ),
  exp_tot as (
    select
      coalesce(sum(amount), 0) as total_club_expenses,
      coalesce(sum(amount) filter (where payment_source = 'cash'), 0) as total_cash_expenses,
      coalesce(sum(amount) filter (where payment_source = 'bank'), 0) as total_bank_expenses
    from public.club_expenses
  ),
  proj_rows as (
    select
      p.id,
      p.status,
      p.funding_source,
      coalesce(p.return_destination, p.funding_source) as return_dest,
      coalesce(p.purchase_price, 0) as purchase_price,
      coalesce((
        select sum(coalesce((elem->>'amount')::numeric, 0))
        from jsonb_array_elements(coalesce(p.project_expenses, '[]'::jsonb)) as elem
      ), 0) as extra_expenses,
      coalesce(p.sale_amount, 0) as sale_amount
    from public.club_projects p
  ),
  proj_tot as (
    select
      coalesce(sum(purchase_price), 0) as total_project_purchase_cost,
      coalesce(sum(extra_expenses), 0) as total_project_extra_expenses,
      coalesce(sum(purchase_price + extra_expenses), 0) as total_project_invested,
      coalesce(sum(greatest(0, (purchase_price + extra_expenses) - sale_amount)) filter (where status = 'active'), 0) as active_projects_capital,
      coalesce(sum(sale_amount), 0) as total_project_revenue,
      coalesce(sum(
        case
          when status <> 'active' then sale_amount - (purchase_price + extra_expenses)
          else 0
        end
      ), 0) as realized_project_net_pl,
      coalesce(sum(purchase_price + extra_expenses) filter (where funding_source = 'bank'), 0) as bank_project_costs,
      coalesce(sum(sale_amount) filter (where return_dest = 'bank'), 0) as bank_project_sales
    from proj_rows
  ),
  top_fines as (
    select
      m.id as member_id,
      m.member_code,
      m.full_name,
      m.profile_image_url,
      m.designation,
      coalesce(sum(coalesce(d.fine_paid, 0)), 0) as total_fine_paid,
      count(*) filter (where coalesce(d.fine_paid, 0) > 0) as fined_months
    from public.members m
    join public.monthly_dues d on d.member_id = m.id
    where m.status = 'active'
    group by m.id, m.member_code, m.full_name, m.profile_image_url, m.designation
    having coalesce(sum(coalesce(d.fine_paid, 0)), 0) > 0
    order by total_fine_paid desc, fined_months desc, m.member_code asc
    limit 5
  ),
  top_payers as (
    select
      m.id as member_id,
      m.member_code,
      m.full_name,
      m.profile_image_url,
      m.designation,
      coalesce(sum(coalesce(d.amount_paid, 0)), 0) as principal_paid,
      coalesce(sum(coalesce(d.fine_paid, 0)), 0) as fine_paid,
      (coalesce(sum(coalesce(d.amount_paid, 0)), 0) + coalesce(sum(coalesce(d.fine_paid, 0)), 0)) as total_paid,
      count(*) filter (where coalesce(d.amount_paid, 0) > 0 or coalesce(d.fine_paid, 0) > 0) as paid_months
    from public.members m
    join public.monthly_dues d on d.member_id = m.id
    where m.status = 'active'
    group by m.id, m.member_code, m.full_name, m.profile_image_url, m.designation
    having (coalesce(sum(coalesce(d.amount_paid, 0)), 0) + coalesce(sum(coalesce(d.fine_paid, 0)), 0)) > 0
    order by total_paid desc, principal_paid desc, paid_months desc, m.member_code asc
    limit 5
  ),
  computed as (
    select
      t.total_principal_collected,
      t.total_fine_collected,
      (t.total_principal_collected + t.total_fine_collected) as total_collected,
      ft.total_admission_fees,
      ft.total_cash_admission_fees,
      ft.total_bank_admission_fees,
      ma.total_active_members,
      ma.total_active_shares,
      b.total_bank_deposited,
      b.total_bank_interest,
      b.total_bank_charges,
      b.total_bank_withdrawals,
      e.total_club_expenses,
      e.total_cash_expenses,
      e.total_bank_expenses,
      pr.total_project_purchase_cost,
      pr.total_project_extra_expenses,
      pr.total_project_invested,
      pr.active_projects_capital,
      pr.total_project_revenue,
      pr.realized_project_net_pl,
      (pr.total_project_revenue - pr.total_project_invested) as total_project_cash_impact,
      ((t.total_principal_collected + t.total_fine_collected) + ft.total_admission_fees + b.total_bank_interest - b.total_bank_charges - e.total_club_expenses - pr.total_project_invested + pr.total_project_revenue) as net_club_available_balance,
      (b.total_bank_deposited + ft.total_bank_admission_fees + b.total_bank_interest - b.total_bank_charges - b.total_bank_withdrawals - e.total_bank_expenses - pr.bank_project_costs + pr.bank_project_sales) as current_bank_balance
    from totals t, fee_tot ft, member_agg ma, bank_tot b, exp_tot e, proj_tot pr
  )
  select json_build_object(
    'totalPrincipalCollected', c.total_principal_collected,
    'totalFineCollected', c.total_fine_collected,
    'totalCollected', c.total_collected,
    'totalAdmissionFees', c.total_admission_fees,
    'totalCashAdmissionFees', c.total_cash_admission_fees,
    'totalBankAdmissionFees', c.total_bank_admission_fees,
    'totalActiveMembers', c.total_active_members,
    'totalActiveShares', c.total_active_shares,
    'totalBankDeposited', c.total_bank_deposited,
    'totalBankInterest', c.total_bank_interest,
    'totalBankCharges', c.total_bank_charges,
    'totalBankWithdrawals', c.total_bank_withdrawals,
    'totalClubExpenses', c.total_club_expenses,
    'totalCashExpenses', c.total_cash_expenses,
    'totalBankExpenses', c.total_bank_expenses,
    'totalProjectPurchaseCost', c.total_project_purchase_cost,
    'totalProjectExtraExpenses', c.total_project_extra_expenses,
    'totalProjectInvested', c.total_project_invested,
    'activeProjectsCapital', c.active_projects_capital,
    'totalProjectRevenue', c.total_project_revenue,
    'realizedProjectNetPL', c.realized_project_net_pl,
    'totalProjectCashImpact', c.total_project_cash_impact,
    'netClubAvailableBalance', c.net_club_available_balance,
    'currentBankBalance', c.current_bank_balance,
    'cashInHandBalance', (c.net_club_available_balance - c.current_bank_balance),
    'topFineContributors', coalesce((select json_agg(row_to_json(top_fines)) from top_fines), '[]'::json),
    'topPaymentContributors', coalesce((select json_agg(row_to_json(top_payers)) from top_payers), '[]'::json),
    'shareCohorts', coalesce((select json_agg(row_to_json(member_cohorts)) from member_cohorts), '[]'::json),
    'datedPoolEvents', coalesce((select json_agg(row_to_json(dated_events)) from dated_events), '[]'::json)
  )
  from computed c;
$$;

grant execute on function public.get_public_club_highlights() to anon, authenticated;
