-- ==============================================================================
-- BONDHON 2017 — MIGRATION: JOIN-DATE COHORT EQUITY & DATED POOL EVENTS
-- Ensures members added after any investment, P&L, fine, or expense only share
-- proportionally in events occurring on or after their join_date.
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
      coalesce(sum(shares_count), 0)::int as total_active_shares
    from public.members
    where status = 'active'
  ),
  member_cohorts as (
    select
      shares_count,
      coalesce(join_date, '2024-04-01')::date as join_date,
      status
    from public.members
    where status = 'active'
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
      ((t.total_principal_collected + t.total_fine_collected) + b.total_bank_interest - b.total_bank_charges - e.total_club_expenses - pr.total_project_invested + pr.total_project_revenue) as net_club_available_balance,
      (b.total_bank_deposited + b.total_bank_interest - b.total_bank_charges - b.total_bank_withdrawals - e.total_bank_expenses - pr.bank_project_costs + pr.bank_project_sales) as current_bank_balance
    from totals t, member_agg ma, bank_tot b, exp_tot e, proj_tot pr
  )
  select json_build_object(
    'totalPrincipalCollected', c.total_principal_collected,
    'totalFineCollected', c.total_fine_collected,
    'totalCollected', c.total_collected,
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
