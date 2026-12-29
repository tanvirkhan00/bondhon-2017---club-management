import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useClubData } from '../../hooks/useClubData';
import { useAuth } from '../../hooks/useAuth';
import { MonthlyDue } from '../../types';
import { FISCAL_YEARS, formatBDT, formatDate, getMonthName, MONTH_NAMES } from '../../utils/formatters';
import {
  calculateDueBreakdown,
  computeClubPoolUnitEconomics,
  computeMemberFinancialSummary,
  isBillingPeriodElapsedOrBilled,
  parseLocalDate,
} from '../../utils/fineCalculator';
import { useLiveLocalGreeting } from '../../hooks/useLocalTimeZone';
import { MetricCard } from '../../components/MetricCard';
import { DashboardClock } from '../../components/DashboardClock';
import {
  CollectionTrendStudio,
  PeriodStatusDonut,
  PaymentChannelDonut,
  ClubEquityAndPoolPie,
} from '../../components/DashboardCharts';
import { PageTransition } from '../../components/ui/MotionPrimitives';
import {
  Users,
  Target,
  Banknote,
  AlertCircle,
  Calendar,
  CheckCircle2,
  ArrowRight,
  CreditCard,
  Landmark,
  Search,
  TrendingUp,
  MessageSquareShare,
  Trophy,
  Briefcase,
} from 'lucide-react';
import { RecordPaymentModal } from '../../components/RecordPaymentModal';

export const AdminDashboard: React.FC = () => {
  const { user, profile, canEditAdmin, isViewer } = useAuth();
  const {
    stats,
    members,
    myMemberRecord,
    selectedMonth,
    setSelectedMonth,
    selectedYear,
    setSelectedYear,
    monthlyDues,
    monthSummaries,
    clubProjects,
    clubExpenses,
    bankDeposits,
    memberFees,
    totalClubPrincipalCollected,
    totalClubFineCollected,
    totalAdmissionFees,
    totalClubCollected,
    totalBankInterest,
    totalBankCharges,
    totalClubExpenses,
    activeProjectsCapital,
    realizedProjectNetPL,
    netClubAvailableBalance,
    currentBankBalance,
    cashInHandBalance,
    pendingBankDeposit,
    bankDepositProgress,
    clubMonthlyTarget,
  } = useClubData();

  const greetingInfo = useLiveLocalGreeting();
  const adminDisplayName =
    myMemberRecord?.full_name ||
    profile?.full_name ||
    (typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
    (user?.email ? user.email.split('@')[0] : 'Admin');

  const [recordPaymentModalOpen, setRecordPaymentModalOpen] = useState(false);
  const [selectedMemberForPayment, setSelectedMemberForPayment] = useState<string | undefined>(
    undefined
  );
  const [pendingSearch, setPendingSearch] = useState('');

  type AnalyticsPreset = 'month' | '6m' | 'year' | 'all' | 'custom';
  const [analyticsPreset, setAnalyticsPreset] = useState<AnalyticsPreset>('month');
  const [customStartDate, setCustomStartDate] = useState<string>(
    () => `${new Date().getFullYear()}-01-01`
  );
  const [customEndDate, setCustomEndDate] = useState<string>(
    () => new Date().toISOString().substring(0, 10)
  );

  const yearlyMemberCollections = useMemo(() => {
    const byYear = new Map<number, { principal: number; fine: number; total: number }>();
    monthlyDues.forEach((d) => {
      const principal = Number(d.amount_paid || 0);
      const fine = Number(d.fine_paid || 0);
      if (principal <= 0 && fine <= 0) return;
      const cur = byYear.get(d.year) || { principal: 0, fine: 0, total: 0 };
      cur.principal += principal;
      cur.fine += fine;
      cur.total += principal + fine;
      byYear.set(d.year, cur);
    });
    return Array.from(byYear.entries())
      .sort(([a], [b]) => a - b)
      .map(([year, vals]) => ({ year, ...vals }));
  }, [monthlyDues]);

  const monthlyFinesByMonth = useMemo(() => {
    const totals = Array<number>(12).fill(0);
    monthlyDues.forEach((d) => {
      if (d.year === selectedYear && d.month >= 1 && d.month <= 12) {
        totals[d.month - 1] += Number(d.fine_paid || 0);
      }
    });
    return totals;
  }, [monthlyDues, selectedYear]);

  const cumulativeOutstandingTotal = useMemo(() => {
    const now = new Date();
    return members
      .filter((m) => m.status === 'active')
      .reduce((sum, m) => {
        const mDues = monthlyDues.filter((d) => d.member_id === m.id);
        return sum + computeMemberFinancialSummary(m, mDues, now).totalOutstanding;
      }, 0);
  }, [members, monthlyDues]);

  const totalActiveShares = useMemo(
    () =>
      Math.max(
        1,
        members
          .filter((m) => m.status === 'active')
          .reduce((sum, m) => sum + (m.shares_count || 1), 0)
      ),
    [members]
  );

  const unitEconomics = useMemo(
    () =>
      computeClubPoolUnitEconomics({
        totalActiveShares,
        totalActiveMembers: members.filter((m) => m.status === 'active').length,
        totalPrincipalCollected: totalClubPrincipalCollected,
        totalFineCollected: totalClubFineCollected,
        totalAdmissionFees,
        totalBankInterest,
        totalClubExpenses,
        totalBankCharges,
        realizedProjectNetPL,
        activeProjectsCapital,
        netClubAvailableBalance,
      }),
    [
      totalActiveShares,
      members,
      totalClubPrincipalCollected,
      totalClubFineCollected,
      totalAdmissionFees,
      totalBankInterest,
      totalClubExpenses,
      totalBankCharges,
      realizedProjectNetPL,
      activeProjectsCapital,
      netClubAvailableBalance,
    ]
  );

  const monthlyCashflow = useMemo(() => {
    const inflows = Array<number>(12).fill(0);
    const outflows = Array<number>(12).fill(0);

    monthlyDues.forEach((d) => {
      if (d.year === selectedYear && d.month >= 1 && d.month <= 12) {
        inflows[d.month - 1] += Number(d.amount_paid || 0) + Number(d.fine_paid || 0);
      }
    });

    memberFees.forEach((f) => {
      const dt = parseLocalDate(f.fee_date);
      if (dt.getFullYear() !== selectedYear) return;
      inflows[dt.getMonth()] += Math.max(0, Number(f.amount || 0));
    });

    bankDeposits.forEach((b) => {
      const dt = parseLocalDate(b.deposited_at);
      if (dt.getFullYear() !== selectedYear) return;
      const idx = dt.getMonth();
      if (b.entry_type === 'interest') {
        inflows[idx] += Number(b.amount || 0);
      } else if (b.entry_type === 'charge') {
        outflows[idx] += Number(b.amount || 0);
      }
    });

    clubExpenses.forEach((exp) => {
      const dt = parseLocalDate(exp.expense_date);
      if (dt.getFullYear() !== selectedYear) return;
      outflows[dt.getMonth()] += Number(exp.amount || 0);
    });

    clubProjects.forEach((proj) => {
      const purchaseDt = parseLocalDate(proj.purchase_date);
      if (purchaseDt.getFullYear() === selectedYear) {
        outflows[purchaseDt.getMonth()] += Math.max(0, Number(proj.purchase_price || 0));
      }
      (proj.project_expenses || []).forEach((item) => {
        const expDt = parseLocalDate(item.date || proj.purchase_date);
        if (expDt.getFullYear() === selectedYear) {
          outflows[expDt.getMonth()] += Math.max(0, Number(item.amount || 0));
        }
      });
      if (proj.sale_date && Number(proj.sale_amount || 0) > 0) {
        const saleDt = parseLocalDate(proj.sale_date);
        if (saleDt.getFullYear() === selectedYear) {
          inflows[saleDt.getMonth()] += Math.max(0, Number(proj.sale_amount || 0));
        }
      }
    });

    return monthSummaries.map((m, idx) => ({
      name: m.shortLabel,
      inflow: inflows[idx],
      outflow: outflows[idx],
      net: inflows[idx] - outflows[idx],
    }));
  }, [monthlyDues, memberFees, bankDeposits, clubExpenses, clubProjects, monthSummaries, selectedYear]);

  const periodAnalytics = useMemo(() => {
    const paidRows = monthlyDues.filter(
      (d) => Number(d.amount_paid || 0) + Number(d.fine_paid || 0) > 0
    );
    const sumPrincipal = (rows: MonthlyDue[]) =>
      rows.reduce((s, d) => s + Number(d.amount_paid || 0), 0);
    const sumFines = (rows: MonthlyDue[]) =>
      rows.reduce((s, d) => s + Number(d.fine_paid || 0), 0);

    if (analyticsPreset === 'month') {
      const currentRows = paidRows.filter(
        (d) => d.year === selectedYear && d.month === selectedMonth
      );
      const prevMonth = selectedMonth === 1 ? 12 : selectedMonth - 1;
      const prevYear = selectedMonth === 1 ? selectedYear - 1 : selectedYear;
      const prevRows = paidRows.filter((d) => d.year === prevYear && d.month === prevMonth);
      const principal = sumPrincipal(currentRows);
      const fines = sumFines(currentRows);
      const collected = principal + fines;
      const prevCollected = sumPrincipal(prevRows) + sumFines(prevRows);
      const deltaPct =
        prevCollected > 0 ? Math.round(((collected - prevCollected) / prevCollected) * 100) : null;
      const target = clubMonthlyTarget;
      return {
        label: `${getMonthName(selectedMonth)} ${selectedYear}`,
        comparisonLabel: `vs ${getMonthName(prevMonth)} ${prevYear}`,
        principal,
        fines,
        collected,
        target,
        rate: target > 0 ? Math.round((principal / target) * 100) : 0,
        txCount: currentRows.length,
        deltaPct,
      };
    }

    if (analyticsPreset === '6m') {
      const endKey = selectedYear * 12 + (selectedMonth - 1);
      const startKey = endKey - 5;
      const prevStartKey = startKey - 6;
      const prevEndKey = startKey - 1;
      const currentRows = paidRows.filter((d) => {
        const k = d.year * 12 + (d.month - 1);
        return k >= startKey && k <= endKey;
      });
      const prevRows = paidRows.filter((d) => {
        const k = d.year * 12 + (d.month - 1);
        return k >= prevStartKey && k <= prevEndKey;
      });
      const principal = sumPrincipal(currentRows);
      const fines = sumFines(currentRows);
      const collected = principal + fines;
      const prevCollected = sumPrincipal(prevRows) + sumFines(prevRows);
      const deltaPct =
        prevCollected > 0 ? Math.round(((collected - prevCollected) / prevCollected) * 100) : null;
      const target = clubMonthlyTarget * 6;
      return {
        label: `Last 6 Months (${getMonthName(selectedMonth)} ${selectedYear})`,
        comparisonLabel: 'vs prior 6 months',
        principal,
        fines,
        collected,
        target,
        rate: target > 0 ? Math.round((principal / target) * 100) : 0,
        txCount: currentRows.length,
        deltaPct,
      };
    }

    if (analyticsPreset === 'year') {
      const currentRows = paidRows.filter((d) => d.year === selectedYear);
      const prevRows = paidRows.filter((d) => d.year === selectedYear - 1);
      const principal = sumPrincipal(currentRows);
      const fines = sumFines(currentRows);
      const collected = principal + fines;
      const prevCollected = sumPrincipal(prevRows) + sumFines(prevRows);
      const deltaPct =
        prevCollected > 0 ? Math.round(((collected - prevCollected) / prevCollected) * 100) : null;
      const target = monthSummaries.reduce(
        (s, m) =>
          isBillingPeriodElapsedOrBilled(m.month, selectedYear, m.collected)
            ? s + m.target
            : s,
        0
      );
      return {
        label: `Fiscal Year ${selectedYear}`,
        comparisonLabel: `vs FY ${selectedYear - 1}`,
        principal,
        fines,
        collected,
        target,
        rate: target > 0 ? Math.round((principal / target) * 100) : 0,
        txCount: currentRows.length,
        deltaPct,
      };
    }

    if (analyticsPreset === 'custom') {
      const currentRows = paidRows.filter((d) => {
        if (!d.paid_at) return false;
        const iso = d.paid_at.substring(0, 10);
        return (!customStartDate || iso >= customStartDate) && (!customEndDate || iso <= customEndDate);
      });
      const principal = sumPrincipal(currentRows);
      const fines = sumFines(currentRows);
      const collected = principal + fines;
      return {
        label: `${customStartDate || '...'} to ${customEndDate || '...'}`,
        comparisonLabel: 'Custom paid date window',
        principal,
        fines,
        collected,
        target: 0,
        rate: 100,
        txCount: currentRows.length,
        deltaPct: null as number | null,
      };
    }

    const principal = sumPrincipal(paidRows);
    const fines = sumFines(paidRows);
    const collected = principal + fines;
    return {
      label: 'All-Time Club Ledger',
      comparisonLabel: `${yearlyMemberCollections.length} fiscal years`,
      principal,
      fines,
      collected,
      target: 0,
      rate: 100,
      txCount: paidRows.length,
      deltaPct: null as number | null,
    };
  }, [
    analyticsPreset,
    monthlyDues,
    selectedMonth,
    selectedYear,
    clubMonthlyTarget,
    monthSummaries,
    customStartDate,
    customEndDate,
    yearlyMemberCollections.length,
  ]);

  const effectiveMonthDues = useMemo<MonthlyDue[]>(() => {
    const existingByMember = new Map<string, MonthlyDue>();
    monthlyDues.forEach((d) => {
      if (d.month === selectedMonth && d.year === selectedYear) {
        existingByMember.set(d.member_id, d);
      }
    });

    const selectedPeriodKey = selectedYear * 100 + selectedMonth;
    const list: MonthlyDue[] = [];

    members
      .filter((m) => m.status === 'active')
      .forEach((m) => {
        const existing = existingByMember.get(m.id);
        if (existing) {
          list.push(existing);
          return;
        }
        const joinParsed = parseLocalDate(m.join_date || '2024-04-01');
        const joinPeriodKey = joinParsed.getFullYear() * 100 + (joinParsed.getMonth() + 1);
        if (joinPeriodKey <= selectedPeriodKey) {
          list.push({
            id: `virtual-${selectedYear}-${selectedMonth}-${m.id}`,
            member_id: m.id,
            member: m,
            month: selectedMonth,
            year: selectedYear,
            amount_due: m.monthly_contribution || (m.shares_count || 1) * 500,
            amount_paid: 0,
            fine_due: 0,
            fine_paid: 0,
            status: 'unpaid',
            paid_at: null,
          });
        }
      });

    return list;
  }, [members, monthlyDues, selectedMonth, selectedYear]);

  const unpaidDues = useMemo(() => {
    const now = new Date();
    const q = pendingSearch.trim().toLowerCase();
    return effectiveMonthDues.filter((d) => {
      const bd = calculateDueBreakdown(d, d.member?.shares_count, now);
      if (bd.isFullySettled) return false;
      if (!q) return true;
      const name = (d.member?.full_name || '').toLowerCase();
      const code = (d.member?.member_code || '').toLowerCase();
      const phone = (d.member?.phone || '').toLowerCase();
      return name.includes(q) || code.includes(q) || phone.includes(q);
    });
  }, [effectiveMonthDues, pendingSearch]);

  const recentPayments = useMemo(
    () =>
      [...monthlyDues]
        .filter((d) => d.amount_paid > 0 && d.paid_at)
        .sort((a, b) => (b.paid_at || '').localeCompare(a.paid_at || ''))
        .slice(0, 8),
    [monthlyDues]
  );

  return (
    <PageTransition className="space-y-6">
      {/* 1. CLEAN ARCHITECTURAL HEADER */}
      <header className="pb-5 border-b border-[#233452] space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#9BB0CD]">
              <span className="text-[#38BDF8] font-medium">
                {greetingInfo.periodLabel} · {greetingInfo.zoneCity} ({greetingInfo.shortZone})
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#F0C56E] font-medium">
                {isViewer ? 'President Executive View' : 'Executive Overview'}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#F3F6FC] truncate">
              {greetingInfo.greeting}, <span className="text-[#38BDF8]">{adminDisplayName}</span>
            </h1>
          </div>

          <DashboardClock />
        </div>

        {/* Single-Line Controls & Primary CTA */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center bg-[#111B2E] border border-[#233452] rounded-xl divide-x divide-[#233452] overflow-hidden self-start max-w-full">
            <label className="flex items-center gap-1.5 pl-3 pr-2 py-2 cursor-pointer">
              <Calendar className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" />
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                aria-label="Select month"
                className="text-xs font-semibold text-[#F3F6FC] bg-transparent focus:outline-hidden cursor-pointer pr-1"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={idx + 1} value={idx + 1} className="bg-[#111B2E] text-[#F3F6FC]">
                    {name}
                  </option>
                ))}
              </select>
            </label>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              aria-label="Select year"
              className="px-3 py-2 text-xs font-semibold font-mono tabular-nums text-[#F3F6FC] bg-transparent focus:outline-hidden cursor-pointer"
            >
              {FISCAL_YEARS.map((yr) => (
                <option key={yr} value={yr} className="bg-[#111B2E] text-[#F3F6FC]">
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/admin/notices"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#F3F6FC] bg-[#111B2E] hover:bg-[#17243C] border border-[#233452] rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <MessageSquareShare className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Notices &amp; Group Desk</span>
            </Link>

            {canEditAdmin && (
              <button
                type="button"
                onClick={() => {
                  setSelectedMemberForPayment(undefined);
                  setRecordPaymentModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Record Payment</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {(currentBankBalance < 0 || cashInHandBalance < 0 || netClubAvailableBalance < 0) && (
        <div
          role="alert"
          className="rounded-xl bg-rose-500/12 border border-rose-500/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-200"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <strong className="font-bold text-rose-300 block">
                Financial Reconciliation Warning
              </strong>
              <span>
                Negative balance detected (Bank: {formatBDT(currentBankBalance)} · Cash in Hand:{' '}
                {formatBDT(cashInHandBalance)} · Net Club: {formatBDT(netClubAvailableBalance)}).
                Review bank deposits, withdrawals, expenses, or project funding sources to reconcile.
              </span>
            </div>
          </div>
          <Link
            to="/admin/treasury"
            className="text-xs font-bold text-rose-300 underline hover:text-white whitespace-nowrap shrink-0"
          >
            Inspect Treasury →
          </Link>
        </div>
      )}

      {/* 2. FINANCIAL KPI SNAPSHOT */}
      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#F3F6FC]">
              Period Summary · <span className="text-[#38BDF8]">{periodAnalytics.label}</span>
            </h2>
          </div>

          <div className="inline-flex items-center p-1 bg-[#111B2E] border border-[#233452] rounded-xl text-[11px] font-semibold self-start lg:self-auto max-w-full overflow-x-auto">
            {(
              [
                { id: 'month', label: 'This Month' },
                { id: '6m', label: 'Last 6 Mos' },
                { id: 'year', label: `FY ${selectedYear}` },
                { id: 'all', label: 'All Time' },
                { id: 'custom', label: 'Custom' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAnalyticsPreset(opt.id)}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  analyticsPreset === opt.id
                    ? 'bg-[#1D4ED8] text-white shadow-2xs'
                    : 'text-[#9BB0CD] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {analyticsPreset === 'custom' && (
          <div className="surface-card p-3.5 rounded-xl flex flex-wrap items-center gap-3 text-xs">
            <span className="font-semibold text-slate-200 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Paid Date Range:</span>
            </span>
            <input
              type="date"
              value={customStartDate}
              onChange={(e) => setCustomStartDate(e.target.value)}
              className="w-full sm:w-auto min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#17243C] border border-[#233452] font-mono text-xs text-white"
            />
            <span className="text-[#9BB0CD]">to</span>
            <input
              type="date"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
              className="w-full sm:w-auto min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#17243C] border border-[#233452] font-mono text-xs text-white"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <MetricCard
            label={analyticsPreset === 'month' ? 'Monthly Collected' : 'Period Collected'}
            value={formatBDT(periodAnalytics.collected)}
            subLabel={
              periodAnalytics.fines > 0
                ? `${formatBDT(periodAnalytics.principal)} dues + ${formatBDT(periodAnalytics.fines)} fine → pool`
                : analyticsPreset === 'month'
                ? `${stats.paidMembersCount} paid · ${periodAnalytics.comparisonLabel}`
                : `${periodAnalytics.txCount} entries · ${periodAnalytics.comparisonLabel}`
            }
            icon={Banknote}
            accent="sapphire"
            trend={
              periodAnalytics.deltaPct !== null
                ? {
                    positive: periodAnalytics.deltaPct >= 0,
                    text: `${periodAnalytics.deltaPct >= 0 ? '+' : ''}${periodAnalytics.deltaPct}%`,
                  }
                : {
                    positive: stats.collectionRate >= 70,
                    text: `${stats.collectionRate}% rate`,
                  }
            }
          />

          <MetricCard
            label={
              analyticsPreset === 'month'
                ? 'Monthly Principal Target'
                : periodAnalytics.target > 0
                ? 'Billed Principal Target'
                : 'Avg Per Entry'
            }
            value={
              periodAnalytics.target > 0
                ? formatBDT(periodAnalytics.target)
                : formatBDT(
                    periodAnalytics.txCount > 0
                      ? Math.round(periodAnalytics.collected / periodAnalytics.txCount)
                      : 0
                  )
            }
            subLabel={
              periodAnalytics.target > 0
                ? `${periodAnalytics.rate}% principal attainment`
                : `${periodAnalytics.txCount} transactions`
            }
            icon={Target}
            accent="gold"
          />

          <MetricCard
            label={analyticsPreset === 'month' ? 'Month Outstanding' : 'All-Time Outstanding'}
            value={formatBDT(
              analyticsPreset === 'month' ? stats.totalOutstanding : cumulativeOutstandingTotal
            )}
            subLabel={
              analyticsPreset === 'month'
                ? `${stats.unpaidMembersCount} unpaid · All-time ${formatBDT(
                    cumulativeOutstandingTotal
                  )}`
                : 'Cumulative unpaid principal + fines'
            }
            icon={AlertCircle}
            accent="rose"
            trend={{
              positive:
                (analyticsPreset === 'month'
                  ? stats.totalOutstanding
                  : cumulativeOutstandingTotal) === 0,
              text:
                (analyticsPreset === 'month'
                  ? stats.totalOutstanding
                  : cumulativeOutstandingTotal) === 0
                  ? 'Settled'
                  : 'Pending',
            }}
          />

          <MetricCard
            label="Active Members"
            value={stats.activeMembers}
            subLabel={`${stats.totalMembers} total · ${stats.inactiveMembers} inactive`}
            icon={Users}
            accent="navy"
          />
        </div>

        {/* Club Available Fund & Project P&L Summary Card */}
        <div className="surface-card rounded-2xl px-5 py-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#1D4ED8]/15 border border-[#1D4ED8]/30 text-[#38BDF8] flex items-center justify-center shrink-0">
                <Briefcase className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-[#F3F6FC]">
                  Club Available Fund &amp; Project Profit / Loss
                </h3>
                <p className="text-[11px] text-[#9BB0CD]">
                  Collected member funds adjusted for club expenses, active investments &amp; realized project P&amp;L
                </p>
              </div>
            </div>

            <Link
              to="/admin/projects"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#17243C] hover:bg-[#1E2F4D] border border-[#233452] text-xs font-semibold text-[#38BDF8] transition-colors whitespace-nowrap"
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Projects &amp; P&amp;L ({clubProjects.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-2 border-t border-[#233452] font-mono tabular-nums">
            <div>
              <span className="text-[11px] font-sans text-[#9BB0CD] block">Members Collected</span>
              <span className="text-sm sm:text-base font-extrabold text-[#F3F6FC]">
                {formatBDT(totalClubCollected)}
              </span>
              {totalBankInterest > 0 && (
                <span className="text-[10px] text-[#F0C56E] block">
                  +{formatBDT(totalBankInterest)} bank interest
                </span>
              )}
            </div>

            <div>
              <span className="text-[11px] font-sans text-[#9BB0CD] block">Club Expenses &amp; Fees</span>
              <span className="text-sm sm:text-base font-extrabold text-rose-400">
                -{formatBDT(totalClubExpenses + totalBankCharges)}
              </span>
              <span className="text-[10px] text-[#9BB0CD] block">Deducted from pool</span>
            </div>

            <div>
              <span className="text-[11px] font-sans text-[#9BB0CD] block">Active Project Capital</span>
              <span className="text-sm sm:text-base font-extrabold text-[#F0C56E]">
                {formatBDT(activeProjectsCapital)}
              </span>
              <span className="text-[10px] text-[#9BB0CD] block">
                {clubProjects.filter((p) => p.status === 'active').length} active assets
              </span>
            </div>

            <div>
              <span className="text-[11px] font-sans text-[#9BB0CD] block">Project Net Profit / Loss</span>
              <span
                className={`text-sm sm:text-base font-extrabold ${
                  realizedProjectNetPL >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {realizedProjectNetPL >= 0
                  ? `+${formatBDT(realizedProjectNetPL)}`
                  : `-${formatBDT(Math.abs(realizedProjectNetPL))}`}
              </span>
              <span className="text-[10px] text-[#9BB0CD] block">Realized P&amp;L</span>
            </div>

            <div className="col-span-2 sm:col-span-1 lg:text-right">
              <span className="text-[11px] font-sans font-semibold text-[#38BDF8] block">
                Club Available Fund
              </span>
              <span className="text-base sm:text-lg font-extrabold text-[#38BDF8]">
                {formatBDT(netClubAvailableBalance)}
              </span>
              <span className="text-[10px] text-[#9BB0CD] block">Liquid Bank + Cash</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2.5 border-t border-[#233452]/80 text-xs font-mono tabular-nums">
            <div>
              <span className="text-[10px] font-sans text-[#9BB0CD] block">Net Value / Active Share</span>
              <span className="text-sm font-extrabold text-[#38BDF8]">
                {formatBDT(Math.round(unitEconomics.netEquityPerShare))}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-sans text-[#9BB0CD] block">
                Fine Pool Dividend / Share
              </span>
              <span className="text-sm font-extrabold text-[#F0C56E]">
                +{formatBDT(Math.round(unitEconomics.finePoolPerShare))}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-sans text-[#9BB0CD] block">
                Active Project Capital / Share
              </span>
              <span className="text-sm font-bold text-[#F3F6FC]">
                {formatBDT(Math.round(unitEconomics.activeProjectCapitalPerShare))}
              </span>
            </div>
            <div className="sm:text-right">
              <span className="text-[10px] font-sans text-[#9BB0CD] block">
                Total Net Club Worth ({unitEconomics.totalActiveShares} sh)
              </span>
              <span className="text-sm font-extrabold text-emerald-400">
                {formatBDT(Math.round(unitEconomics.totalPoolNetWorth))}
              </span>
            </div>
          </div>
        </div>

        {/* Single-Row Sonali Bank PLC Treasury Reserve Bar */}
        <div className="surface-card rounded-2xl px-5 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#17243C] border border-[#223862] text-[#D6AC62] flex items-center justify-center shrink-0">
              <Landmark className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-xs sm:text-sm font-bold text-[#F3F6FC] block truncate">
                Sonali Bank PLC Reserve
              </span>
              <span className="text-[11px] font-mono text-[#9BB0CD] block truncate">
                A/C 2102201027292 · Bhedarganj Branch
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-mono tabular-nums">
            <div>
              <span className="text-[11px] font-sans text-[#9BB0CD] block">Club Available</span>
              <span className="text-sm font-bold text-[#38BDF8]">
                {formatBDT(netClubAvailableBalance)}
              </span>
            </div>
            <div className="hidden sm:block h-7 w-px bg-[#233452]" />
            <div>
              <span className="text-[11px] font-sans text-[#9BB0CD] block">Bank Cash</span>
              <span className="text-sm font-bold text-[#F3F6FC]">
                {formatBDT(currentBankBalance)}
              </span>
            </div>
            <div className="hidden sm:block h-7 w-px bg-[#233452]" />
            <div>
              <span className="text-[11px] font-sans text-[#9BB0CD] block">Cash in Hand</span>
              <span className="text-sm font-bold text-[#F0C56E]">
                {formatBDT(pendingBankDeposit)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-4 shrink-0">
            <div className="flex items-center gap-2.5 w-36 sm:w-44">
              <div className="flex-1 h-1.5 bg-[#17243C] rounded-full overflow-hidden border border-[#233452]">
                <div
                  style={{ width: `${bankDepositProgress}%` }}
                  className="h-full bg-[#38BDF8] rounded-full transition-all duration-300"
                />
              </div>
              <span className="text-[11px] font-mono font-bold text-[#60A5FA] tabular-nums shrink-0">
                {bankDepositProgress}%
              </span>
            </div>

            <Link
              to="/admin/treasury"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#60A5FA] hover:underline whitespace-nowrap shrink-0"
            >
              <span>Full Treasury</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 3. PRIMARY ANALYTICS CHARTS */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <CollectionTrendStudio
            selectedYear={selectedYear}
            monthSummaries={monthSummaries}
            monthlyFinesByMonth={monthlyFinesByMonth}
            yearlyCollections={yearlyMemberCollections}
            monthlyCashflow={monthlyCashflow}
            periodLabel={periodAnalytics.label}
          />

          <PeriodStatusDonut
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            collectionRate={stats.collectionRate}
            paidCount={stats.paidMembersCount}
            partialCount={stats.partialMembersCount}
            unpaidCount={stats.unpaidMembersCount}
          />
        </div>

        {/* Enterprise Channel Mix & Per-Share Equity Valuation Pies */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <PaymentChannelDonut
            monthlyDues={monthlyDues}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
          />

          <ClubEquityAndPoolPie
            unitEconomics={unitEconomics}
            totalPrincipalCollected={totalClubPrincipalCollected}
            totalFineCollected={totalClubFineCollected}
            totalBankInterest={totalBankInterest}
            totalClubExpenses={totalClubExpenses}
            totalBankCharges={totalBankCharges}
            activeProjectsCapital={activeProjectsCapital}
            realizedProjectNetPL={realizedProjectNetPL}
            currentBankBalance={currentBankBalance}
            cashInHandBalance={cashInHandBalance}
          />
        </div>

        <div className="flex justify-end px-1">
          <Link
            to="/admin/analytics"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9BB0CD] hover:text-[#38BDF8] transition-colors"
          >
            <Trophy className="w-3.5 h-3.5 text-[#F0C56E]" />
            <span>Open Member Standings (Max Joma / Due / Jorimana) &amp; Revenue Mix</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      {/* 4. OPERATIONS WORKBENCH (Pending Contributions + Recent Payments) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 surface-card rounded-2xl flex flex-col overflow-hidden min-w-0">
          <div className="px-5 py-4 border-b border-[#233452] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#F3F6FC]">
                Pending Contributions ({unpaidDues.length})
              </h3>
              <p className="text-xs text-[#9BB0CD]">
                {getMonthName(selectedMonth)} {selectedYear} unpaid roster
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="relative flex-1 sm:w-44">
                <Search className="w-3.5 h-3.5 text-[#9BB0CD] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={pendingSearch}
                  onChange={(e) => setPendingSearch(e.target.value)}
                  placeholder="Filter member..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#17243C] border border-[#233452] rounded-lg text-[#F3F6FC] placeholder:text-[#9BB0CD] focus:outline-hidden focus:border-[#1D4ED8]"
                />
              </div>
              <Link
                to="/admin/payments"
                className="text-xs font-semibold text-[#60A5FA] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto max-h-80 divide-y divide-[#233452]">
            {unpaidDues.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs text-[#9BB0CD]">
                <CheckCircle2 className="w-8 h-8 text-[#60A5FA] mx-auto mb-2" />
                <p className="font-semibold text-slate-200">
                  {pendingSearch
                    ? 'No matching unpaid members found.'
                    : `All active members have settled ${getMonthName(selectedMonth)}!`}
                </p>
              </div>
            ) : (
              unpaidDues.slice(0, 8).map((due) => {
                const bd = calculateDueBreakdown(due, due.member?.shares_count);
                return (
                  <div
                    key={due.id}
                    className="px-4 sm:px-5 py-3 flex flex-col xs:flex-row xs:items-center justify-between text-xs gap-2.5 sm:gap-3 hover:bg-[#17243C]/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="font-mono text-[11px] font-semibold text-[#9BB0CD] shrink-0">
                          {due.member?.member_code}
                        </span>
                        <span className="text-[#9BB0CD] shrink-0" aria-hidden="true">
                          ·
                        </span>
                        <Link
                          to={`/admin/members/${due.member_id}`}
                          className="font-semibold text-[#F3F6FC] hover:text-[#60A5FA] truncate"
                        >
                          {due.member?.full_name}
                        </Link>
                      </div>
                      <span className="block text-[11px] text-[#9BB0CD] mt-0.5 font-mono truncate">
                        {due.member?.phone || 'No phone'} · {due.member?.shares_count || 1}{' '}
                        {(due.member?.shares_count || 1) > 1 ? 'shares' : 'share'}
                        {bd.fineOutstanding > 0 && ` · Fine +${formatBDT(bd.fineOutstanding)}`}
                      </span>
                    </div>

                    <div className="flex items-center justify-between xs:justify-end gap-3 shrink-0">
                      <div className="text-left xs:text-right">
                        <span className="font-mono font-bold text-rose-400 block tabular-nums">
                          {formatBDT(bd.totalOutstanding)}
                        </span>
                        <span className="text-[10px] font-medium text-[#9BB0CD] capitalize">
                          {due.status}
                        </span>
                      </div>
                      {canEditAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMemberForPayment(due.member_id);
                            setRecordPaymentModalOpen(true);
                          }}
                          className="min-h-[36px] px-3 py-1.5 text-[11px] font-bold text-[#7EB6FF] bg-[#1D4ED8]/15 hover:bg-[#1D4ED8]/25 rounded-lg border border-[#60A5FA]/35 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          + Pay
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-6 surface-card rounded-2xl flex flex-col overflow-hidden min-w-0">
          <div className="px-5 py-4 border-b border-[#233452] flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#F3F6FC]">
                Recent Member Payments ({recentPayments.length})
              </h3>
              <p className="text-xs text-[#9BB0CD]">Latest verified settlements</p>
            </div>

            <Link
              to="/admin/payment-history"
              className="text-xs font-semibold text-[#60A5FA] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>Full Ledger</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="flex-1 overflow-y-auto max-h-80 divide-y divide-[#233452]">
            {recentPayments.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs text-[#9BB0CD]">
                No recent member payments recorded yet.
              </div>
            ) : (
              recentPayments.map((due) => (
                <div
                  key={due.id}
                  className="px-5 py-3 flex items-center justify-between text-xs gap-3 hover:bg-[#17243C]/60 transition-colors"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/admin/members/${due.member_id}`}
                      className="font-semibold text-[#F3F6FC] hover:text-[#60A5FA] block truncate"
                    >
                      {due.member?.full_name || 'Member'}
                    </Link>
                    <span className="text-[11px] text-[#9BB0CD] font-mono">
                      {due.member?.member_code} · {getMonthName(due.month)} {due.year} ·{' '}
                      {due.paid_at ? formatDate(due.paid_at) : 'Paid'}
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-mono font-bold text-[#38BDF8] text-sm block tabular-nums">
                      +{formatBDT(due.amount_paid)}
                    </span>
                    {Number(due.fine_paid || 0) > 0 && (
                      <span className="text-[10px] font-mono text-[#F0C56E] tabular-nums">
                        +{formatBDT(due.fine_paid)} fine
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {canEditAdmin && (
        <RecordPaymentModal
          isOpen={recordPaymentModalOpen}
          onClose={() => setRecordPaymentModalOpen(false)}
          initialMemberId={selectedMemberForPayment}
          initialMonth={selectedMonth}
          initialYear={selectedYear}
        />
      )}
    </PageTransition>
  );
};
