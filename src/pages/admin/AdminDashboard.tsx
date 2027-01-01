import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useClubData } from '../../hooks/useClubData';
import { useAuth } from '../../hooks/useAuth';
import { useAdminRealtime } from '../../contexts/AdminRealtimeContext';
import { Member, MonthlyDue } from '../../types';
import { formatBDT, formatDate, getMonthName } from '../../utils/formatters';
import {
  calculateDueBreakdown,
  computeClubPoolUnitEconomics,
  computeMemberFinancialSummary,
  isBillingPeriodElapsedOrBilled,
  parseLocalDate,
} from '../../utils/fineCalculator';
import { useLiveLocalGreeting } from '../../hooks/useLocalTimeZone';
import { ClubPulseHero } from '../../components/admin/analytics/ClubPulseHero';
import {
  MemberAvatar,
  SpotCard,
  AnimatedNumber,
} from '../../components/admin/analytics/AnalyticsPrimitives';
import {
  KpiSparkCard,
  CollectionAreaChart,
  PaymentStatusInteractiveDonut,
  FundFlowWaterfallChart,
  PaymentChannelsDonut,
  RankedMemberBars,
  LiveActivityFeed,
} from '../../components/admin/analytics/DashboardAnalyticsWidgets';
import { MemberDuesHeatmap } from '../../components/admin/analytics/MemberDuesHeatmap';
import { PageTransition } from '../../components/ui/MotionPrimitives';
import { RecordPaymentModal } from '../../components/RecordPaymentModal';
import { EditPaymentModal } from '../../components/EditPaymentModal';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Landmark,
  Search,
  TrendingUp,
  Trophy,
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const { user, profile, canEditAdmin, isViewer } = useAuth();
  const { liveEvents, pulsedKeys } = useAdminRealtime();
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
    adminNotifications,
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
  const [paymentModalPeriod, setPaymentModalPeriod] = useState<{ month: number; year: number } | null>(
    null
  );
  const [editingDue, setEditingDue] = useState<MonthlyDue | null>(null);
  const [pendingSearch, setPendingSearch] = useState('');

  type AnalyticsPreset = 'month' | '6m' | 'year' | 'all' | 'custom';
  const [analyticsPreset, setAnalyticsPreset] = useState<AnalyticsPreset>('month');
  const [customStartDate, setCustomStartDate] = useState<string>(
    () => `${new Date().getFullYear()}-01-01`
  );
  const [customEndDate, setCustomEndDate] = useState<string>(
    () => new Date().toISOString().substring(0, 10)
  );

  const openRecordPayment = (memberId?: string, month?: number, year?: number) => {
    setSelectedMemberForPayment(memberId);
    if (month && year) {
      setPaymentModalPeriod({ month, year });
    } else {
      setPaymentModalPeriod(null);
    }
    setRecordPaymentModalOpen(true);
  };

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

  // Real sparkline series computed strictly from live data (zero mock/random numbers)
  const sparklines = useMemo(() => {
    const collectedSeries = monthSummaries.map(
      (m, idx) => m.collected + (monthlyFinesByMonth[idx] || 0)
    );
    const targetSeries = monthSummaries.map((m) => m.target);
    const outstandingSeries = monthSummaries.map((m) => Math.max(0, m.target - m.collected));

    const activeMembers = members.filter((m) => m.status === 'active');
    const activeGrowthSeries = Array.from({ length: 12 }, (_, idx) => {
      const endPeriodKey = selectedYear * 100 + (idx + 1);
      return activeMembers.filter((m) => {
        const dt = parseLocalDate(m.join_date || '2024-04-01');
        return dt.getFullYear() * 100 + (dt.getMonth() + 1) <= endPeriodKey;
      }).length;
    });

    return {
      collectedSeries,
      targetSeries,
      outstandingSeries,
      activeGrowthSeries,
    };
  }, [monthSummaries, monthlyFinesByMonth, members, selectedYear]);

  // Real top paid & top due ranked member standings using existing financial calculator
  const { topPaidMembers, topDueMembers } = useMemo(() => {
    const now = new Date();
    const duesByMember = new Map<string, MonthlyDue[]>();
    monthlyDues.forEach((d) => {
      const arr = duesByMember.get(d.member_id) || [];
      arr.push(d);
      duesByMember.set(d.member_id, arr);
    });

    const paidList: Array<{ member: Member; amount: number; subtitle: string }> = [];
    const dueList: Array<{ member: Member; amount: number; subtitle: string }> = [];

    members
      .filter((m) => m.status === 'active')
      .forEach((m) => {
        const mDues = duesByMember.get(m.id) || [];
        const summary = computeMemberFinancialSummary(m, mDues, now);
        const totalPaid = summary.totalPaid + summary.totalFinePaid;
        if (totalPaid > 0) {
          paidList.push({
            member: m,
            amount: totalPaid,
            subtitle: `${m.shares_count || 1} ${(m.shares_count || 1) > 1 ? 'shares' : 'share'} · ${formatBDT(summary.totalPaid)} dues`,
          });
        }
        if (summary.totalOutstanding > 0) {
          dueList.push({
            member: m,
            amount: summary.totalOutstanding,
            subtitle:
              summary.totalFinePending > 0
                ? `${summary.unpaidMonthsCount} unpaid · +${formatBDT(summary.totalFinePending)} fine`
                : `${summary.unpaidMonthsCount} unpaid months`,
          });
        }
      });

    paidList.sort((a, b) => b.amount - a.amount);
    dueList.sort((a, b) => b.amount - a.amount);

    return { topPaidMembers: paidList, topDueMembers: dueList };
  }, [members, monthlyDues]);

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

  // Use month summary directly for Club Pulse ring so it reflects selectedMonth accurately
  const selectedMonthSummary = monthSummaries[selectedMonth - 1];
  const monthCollectedForPulse = selectedMonthSummary?.collected ?? stats.totalCollected;
  const monthTargetForPulse = selectedMonthSummary?.target ?? clubMonthlyTarget;

  return (
    <PageTransition className="space-y-5 sm:space-y-6">
      {/* 1. CLUB PULSE HERO (with untouched Panda Watch & live Weather widget) */}
      <ClubPulseHero
        greeting={greetingInfo.greeting}
        adminName={adminDisplayName}
        periodLabel={greetingInfo.periodLabel}
        zoneCity={greetingInfo.zoneCity}
        shortZone={greetingInfo.shortZone}
        isViewer={isViewer}
        canEditAdmin={canEditAdmin}
        selectedMonth={selectedMonth}
        selectedYear={selectedYear}
        onChangeMonth={setSelectedMonth}
        onChangeYear={setSelectedYear}
        collectionRate={stats.collectionRate}
        monthCollected={monthCollectedForPulse}
        monthTarget={monthTargetForPulse}
        availableFund={netClubAvailableBalance}
        paidCount={stats.paidMembersCount}
        totalEligible={effectiveMonthDues.length}
        onRecordPayment={() => openRecordPayment(undefined, selectedMonth, selectedYear)}
        pulseStamp={pulsedKeys.pulse}
      />

      {/* Financial Reconciliation Warning (preserved) */}
      {(currentBankBalance < 0 || cashInHandBalance < 0 || netClubAvailableBalance < 0) && (
        <div
          role="alert"
          className="rounded-xl bg-[#F06A6A]/12 border border-[#F06A6A]/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#EDEFF3]"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircle className="w-4 h-4 text-[#F06A6A] shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold text-[#F06A6A] block">
                Financial Reconciliation Warning
              </strong>
              <span className="text-[12px] text-[#EDEFF3]/85">
                Negative balance detected (Bank: {formatBDT(currentBankBalance)} · Cash in Hand:{' '}
                {formatBDT(cashInHandBalance)} · Net Club: {formatBDT(netClubAvailableBalance)}).
                Review bank deposits, withdrawals, expenses, or project funding sources to reconcile.
              </span>
            </div>
          </div>
          <Link
            to="/admin/treasury"
            className="text-[12px] font-semibold text-[#F06A6A] underline hover:text-white whitespace-nowrap shrink-0"
          >
            Inspect Treasury →
          </Link>
        </div>
      )}

      {/* 2. PERIOD PRESET BAR + 4 KPI SPARKLINE CARDS */}
      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-[#EDEFF3]">
            Period Summary · <span className="text-[#3DD6C6]">{periodAnalytics.label}</span>
          </h2>

          <div className="inline-flex items-center p-1 bg-[#171A21] border border-[#2A2F3A] rounded-xl text-[12px] font-medium self-start lg:self-auto max-w-full overflow-x-auto">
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
                className={`min-h-[38px] sm:min-h-[30px] px-3 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  analyticsPreset === opt.id
                    ? 'bg-[#5B8DEF] text-[#0E1014] font-semibold'
                    : 'text-[#9AA4B2] hover:text-[#EDEFF3]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {analyticsPreset === 'custom' && (
          <div className="rounded-xl bg-[#171A21] border border-[#2A2F3A] p-3.5 flex flex-wrap items-center gap-3 text-[12px]">
            <span className="font-medium text-[#EDEFF3] flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#3DD6C6]" />
              <span>Paid Date Range:</span>
            </span>
            <input
              type="date"
              value={customStartDate}
              onChange={(e) => setCustomStartDate(e.target.value)}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg bg-[#121419] border border-[#2A2F3A] font-mono text-[12px] text-[#EDEFF3]"
            />
            <span className="text-[#9AA4B2]">to</span>
            <input
              type="date"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg bg-[#121419] border border-[#2A2F3A] font-mono text-[12px] text-[#EDEFF3]"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiSparkCard
            label={analyticsPreset === 'month' ? 'Monthly Collected' : 'Period Collected'}
            value={periodAnalytics.collected}
            sublabel={
              periodAnalytics.fines > 0
                ? `${formatBDT(periodAnalytics.principal)} dues + ${formatBDT(periodAnalytics.fines)} fine`
                : analyticsPreset === 'month'
                ? `${stats.paidMembersCount} paid · ${periodAnalytics.comparisonLabel}`
                : `${periodAnalytics.txCount} entries · ${periodAnalytics.comparisonLabel}`
            }
            changePct={periodAnalytics.deltaPct}
            changeLabel={`${stats.collectionRate}% rate`}
            sparkData={sparklines.collectedSeries}
            sparkColor="#5B8DEF"
            positiveIsGood
            delay={0.02}
            pulseStamp={pulsedKeys.collected}
          />

          <KpiSparkCard
            label={
              analyticsPreset === 'month'
                ? 'Monthly Principal Target'
                : periodAnalytics.target > 0
                ? 'Billed Principal Target'
                : 'Avg Per Entry'
            }
            value={
              periodAnalytics.target > 0
                ? periodAnalytics.target
                : periodAnalytics.txCount > 0
                ? Math.round(periodAnalytics.collected / periodAnalytics.txCount)
                : 0
            }
            sublabel={
              periodAnalytics.target > 0
                ? `${periodAnalytics.rate}% principal attainment`
                : `${periodAnalytics.txCount} transactions`
            }
            changeLabel={periodAnalytics.target > 0 ? `${periodAnalytics.rate}%` : `${periodAnalytics.txCount} tx`}
            sparkData={sparklines.targetSeries}
            sparkColor="#D6AC62"
            delay={0.05}
            pulseStamp={pulsedKeys.pulse}
          />

          <KpiSparkCard
            label={analyticsPreset === 'month' ? 'Month Outstanding' : 'All-Time Outstanding'}
            value={analyticsPreset === 'month' ? stats.totalOutstanding : cumulativeOutstandingTotal}
            sublabel={
              analyticsPreset === 'month'
                ? `${stats.unpaidMembersCount} unpaid · All-time ${formatBDT(cumulativeOutstandingTotal)}`
                : 'Cumulative unpaid principal + fines'
            }
            changeLabel={
              (analyticsPreset === 'month' ? stats.totalOutstanding : cumulativeOutstandingTotal) === 0
                ? 'Settled'
                : 'Pending'
            }
            sparkData={sparklines.outstandingSeries}
            sparkColor="#F06A6A"
            positiveIsGood={false}
            delay={0.08}
            pulseStamp={pulsedKeys.outstanding}
          />

          <KpiSparkCard
            label="Active Members"
            value={stats.activeMembers}
            formatter={(v) => String(Math.round(v))}
            sublabel={`${stats.totalMembers} total · ${stats.inactiveMembers} inactive`}
            changeLabel={`${totalActiveShares} sh`}
            sparkData={sparklines.activeGrowthSeries}
            sparkColor="#3DD6C6"
            delay={0.11}
            pulseStamp={pulsedKeys.members}
          />
        </div>
      </section>

      {/* 3. ASYMMETRIC BENTO ANALYTICS GRID */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <CollectionAreaChart
            selectedYear={selectedYear}
            monthSummaries={monthSummaries}
            monthlyDues={monthlyDues}
            monthlyFinesByMonth={monthlyFinesByMonth}
            yearlyCollections={yearlyMemberCollections}
            pulseStamp={pulsedKeys.collected}
          />

          <PaymentStatusInteractiveDonut
            effectiveMonthDues={effectiveMonthDues}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            collectionRate={stats.collectionRate}
            canEditAdmin={canEditAdmin}
            onPayMember={(memberId) => openRecordPayment(memberId, selectedMonth, selectedYear)}
            pulseStamp={pulsedKeys.collected}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <FundFlowWaterfallChart
            principalCollected={totalClubPrincipalCollected}
            fineCollected={totalClubFineCollected}
            admissionFees={totalAdmissionFees}
            bankInterest={totalBankInterest}
            projectNetPL={realizedProjectNetPL}
            clubExpenses={totalClubExpenses}
            bankCharges={totalBankCharges}
            activeProjectsCapital={activeProjectsCapital}
            availableFund={netClubAvailableBalance}
            pulseStamp={Math.max(pulsedKeys.bank, pulsedKeys.expenses, pulsedKeys.projects, pulsedKeys.collected)}
          />

          <PaymentChannelsDonut
            monthlyDues={monthlyDues}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            pulseStamp={pulsedKeys.collected}
          />
        </div>

        {/* Full-width Interactive Member × Month Dues Heatmap */}
        <MemberDuesHeatmap
          members={members}
          monthlyDues={monthlyDues}
          selectedYear={selectedYear}
          canEditAdmin={canEditAdmin}
          pulseStamp={Math.max(pulsedKeys.collected, pulsedKeys.outstanding)}
          onSelectCell={({ existingDue, memberId, month, year }) => {
            if (!canEditAdmin) return;
            if (existingDue) {
              setEditingDue(existingDue);
            } else {
              openRecordPayment(memberId, month, year);
            }
          }}
        />

        {/* Ranked Bars + Real Live Activity Feed */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <RankedMemberBars
            topPaid={topPaidMembers}
            topDue={topDueMembers}
            pulseStamp={pulsedKeys.collected}
          />

          <LiveActivityFeed
            liveEvents={liveEvents}
            adminNotifications={adminNotifications}
            recentPayments={recentPayments}
            members={members}
          />
        </div>

        <div className="flex justify-end px-1">
          <Link
            to="/admin/analytics"
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#9AA4B2] hover:text-[#5B8DEF] transition-colors"
          >
            <Trophy className="w-3.5 h-3.5 text-[#D6AC62]" />
            <span>Open Member Standings (Max Joma / Due / Jorimana) &amp; Revenue Mix</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      {/* 4. CLUB POOL ECONOMICS & SONALI BANK RESERVE (all existing numbers preserved) */}
      <section className="space-y-4">
        <SpotCard delay={0.1} pulseStamp={Math.max(pulsedKeys.projects, pulsedKeys.expenses, pulsedKeys.bank)} className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#5B8DEF]/15 border border-[#5B8DEF]/30 text-[#5B8DEF] flex items-center justify-center shrink-0">
                <Briefcase className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[14px] font-semibold text-[#EDEFF3] truncate">
                  Club Available Fund &amp; Project Profit / Loss
                </h3>
                <p className="text-[12px] text-[#9AA4B2] truncate">
                  Collected member funds adjusted for club expenses, active investments &amp; realized project P&amp;L
                </p>
              </div>
            </div>

            <Link
              to="/admin/projects"
              className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[34px] px-3 rounded-xl bg-[#1F232C] hover:bg-[#262B36] border border-[#2A2F3A] text-[12px] font-medium text-[#5B8DEF] transition-colors whitespace-nowrap"
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Projects &amp; P&amp;L ({clubProjects.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-3 border-t border-[#2A2F3A] tabular-nums">
            <div>
              <span className="text-[12px] text-[#9AA4B2] block">Members Collected</span>
              <span className="text-[15px] font-semibold text-[#EDEFF3]">
                <AnimatedNumber value={totalClubCollected} formatter={(v) => formatBDT(Math.round(v))} />
              </span>
              {totalBankInterest > 0 && (
                <span className="text-[12px] text-[#D6AC62] block">
                  +{formatBDT(totalBankInterest)} interest
                </span>
              )}
            </div>

            <div>
              <span className="text-[12px] text-[#9AA4B2] block">Club Expenses &amp; Fees</span>
              <span className="text-[15px] font-semibold text-[#F06A6A]">
                -{formatBDT(totalClubExpenses + totalBankCharges)}
              </span>
              <span className="text-[12px] text-[#9AA4B2] block">Deducted from pool</span>
            </div>

            <div>
              <span className="text-[12px] text-[#9AA4B2] block">Active Project Capital</span>
              <span className="text-[15px] font-semibold text-[#E5A84B]">
                {formatBDT(activeProjectsCapital)}
              </span>
              <span className="text-[12px] text-[#9AA4B2] block">
                {clubProjects.filter((p) => p.status === 'active').length} active assets
              </span>
            </div>

            <div>
              <span className="text-[12px] text-[#9AA4B2] block">Project Net Profit / Loss</span>
              <span
                className={`text-[15px] font-semibold ${
                  realizedProjectNetPL >= 0 ? 'text-[#3FB984]' : 'text-[#F06A6A]'
                }`}
              >
                {realizedProjectNetPL >= 0
                  ? `+${formatBDT(realizedProjectNetPL)}`
                  : `-${formatBDT(Math.abs(realizedProjectNetPL))}`}
              </span>
              <span className="text-[12px] text-[#9AA4B2] block">Realized P&amp;L</span>
            </div>

            <div className="col-span-2 sm:col-span-1 lg:text-right">
              <span className="text-[12px] font-medium text-[#3DD6C6] block">
                Club Available Fund
              </span>
              <span className="text-[17px] font-semibold text-[#3DD6C6]">
                <AnimatedNumber value={netClubAvailableBalance} formatter={(v) => formatBDT(Math.round(v))} />
              </span>
              <span className="text-[12px] text-[#9AA4B2] block">Liquid Bank + Cash</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#2A2F3A]/80 text-[12px] tabular-nums">
            <div>
              <span className="text-[#9AA4B2] block">Net Value / Active Share</span>
              <span className="text-[14px] font-semibold text-[#5B8DEF]">
                {formatBDT(Math.round(unitEconomics.netEquityPerShare))}
              </span>
            </div>
            <div>
              <span className="text-[#9AA4B2] block">Fine Pool Dividend / Share</span>
              <span className="text-[14px] font-semibold text-[#D6AC62]">
                +{formatBDT(Math.round(unitEconomics.finePoolPerShare))}
              </span>
            </div>
            <div>
              <span className="text-[#9AA4B2] block">Active Project Capital / Share</span>
              <span className="text-[14px] font-semibold text-[#EDEFF3]">
                {formatBDT(Math.round(unitEconomics.activeProjectCapitalPerShare))}
              </span>
            </div>
            <div className="sm:text-right">
              <span className="text-[#9AA4B2] block">
                Total Net Club Worth ({unitEconomics.totalActiveShares} sh)
              </span>
              <span className="text-[14px] font-semibold text-[#3FB984]">
                {formatBDT(Math.round(unitEconomics.totalPoolNetWorth))}
              </span>
            </div>
          </div>
        </SpotCard>

        {/* Single-Row Sonali Bank PLC Reserve Bar */}
        <SpotCard
          delay={0.14}
          pulseStamp={pulsedKeys.bank}
          className="px-4 sm:px-5 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#1F232C] border border-[#2A2F3A] text-[#D6AC62] flex items-center justify-center shrink-0">
              <Landmark className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[14px] font-semibold text-[#EDEFF3] block truncate">
                Sonali Bank PLC Reserve
              </span>
              <span className="text-[12px] font-mono text-[#9AA4B2] block truncate">
                A/C 2102201027292 · Bhedarganj Branch
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px] tabular-nums">
            <div>
              <span className="text-[#9AA4B2] block">Club Available</span>
              <span className="text-[14px] font-semibold text-[#3DD6C6]">
                {formatBDT(netClubAvailableBalance)}
              </span>
            </div>
            <div className="hidden sm:block h-7 w-px bg-[#2A2F3A]" />
            <div>
              <span className="text-[#9AA4B2] block">Bank Cash</span>
              <span className="text-[14px] font-semibold text-[#EDEFF3]">
                {formatBDT(currentBankBalance)}
              </span>
            </div>
            <div className="hidden sm:block h-7 w-px bg-[#2A2F3A]" />
            <div>
              <span className="text-[#9AA4B2] block">Cash in Hand</span>
              <span className="text-[14px] font-semibold text-[#E5A84B]">
                {formatBDT(pendingBankDeposit)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-4 shrink-0">
            <div className="flex items-center gap-2.5 w-36 sm:w-44">
              <div className="flex-1 h-1.5 bg-[#121419] rounded-full overflow-hidden border border-[#2A2F3A]">
                <div
                  style={{ width: `${bankDepositProgress}%` }}
                  className="h-full bg-[#3DD6C6] rounded-full transition-all duration-500"
                />
              </div>
              <span className="text-[12px] font-semibold text-[#3DD6C6] tabular-nums shrink-0">
                {bankDepositProgress}%
              </span>
            </div>

            <Link
              to="/admin/treasury"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5B8DEF] hover:underline whitespace-nowrap shrink-0"
            >
              <span>Full Treasury</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </SpotCard>
      </section>

      {/* 5. OPERATIONS WORKBENCH (Pending Contributions + Recent Payments preserved) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <SpotCard delay={0.16} pulseStamp={pulsedKeys.outstanding} className="lg:col-span-6 flex flex-col min-w-0">
          <div className="px-4 sm:px-5 py-4 border-b border-[#2A2F3A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-semibold text-[#EDEFF3]">
                Pending Contributions ({unpaidDues.length})
              </h3>
              <p className="text-[12px] text-[#9AA4B2]">
                {getMonthName(selectedMonth)} {selectedYear} unpaid roster
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="relative flex-1 sm:w-44">
                <Search className="w-3.5 h-3.5 text-[#9AA4B2] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={pendingSearch}
                  onChange={(e) => setPendingSearch(e.target.value)}
                  placeholder="Filter member..."
                  aria-label="Filter pending contributions"
                  className="w-full min-h-[44px] sm:min-h-[34px] pl-8 pr-2.5 text-[12px] bg-[#121419] border border-[#2A2F3A] rounded-lg text-[#EDEFF3] placeholder:text-[#9AA4B2] focus:outline-none focus:border-[#5B8DEF]"
                />
              </div>
              <Link
                to="/admin/payments"
                className="text-[12px] font-medium text-[#5B8DEF] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto max-h-80 divide-y divide-[#2A2F3A]">
            {unpaidDues.length === 0 ? (
              <div className="py-12 px-4 text-center text-[13px] text-[#9AA4B2]">
                <CheckCircle2 className="w-8 h-8 text-[#3FB984] mx-auto mb-2" />
                <p className="font-medium text-[#EDEFF3]">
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
                    className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between text-[13px] gap-2.5 hover:bg-[#1F232C]/60 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MemberAvatar
                        name={due.member?.full_name}
                        memberCode={due.member?.member_code}
                        src={due.member?.profile_image_url}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="font-mono text-[12px] text-[#9AA4B2] shrink-0">
                            {due.member?.member_code}
                          </span>
                          <span className="text-[#9AA4B2] shrink-0" aria-hidden="true">
                            ·
                          </span>
                          <Link
                            to={`/admin/members/${due.member_id}`}
                            className="font-medium text-[#EDEFF3] hover:text-[#5B8DEF] truncate"
                          >
                            {due.member?.full_name}
                          </Link>
                        </div>
                        <span className="block text-[12px] text-[#9AA4B2] mt-0.5 truncate">
                          {due.member?.phone || 'No phone'} · {due.member?.shares_count || 1}{' '}
                          {(due.member?.shares_count || 1) > 1 ? 'shares' : 'share'}
                          {bd.fineOutstanding > 0 && ` · Fine +${formatBDT(bd.fineOutstanding)}`}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-left sm:text-right tabular-nums">
                        <span className="font-semibold text-[#F06A6A] block">
                          {formatBDT(bd.totalOutstanding)}
                        </span>
                        <span className="text-[12px] text-[#9AA4B2] capitalize">{due.status}</span>
                      </div>
                      {canEditAdmin && (
                        <button
                          type="button"
                          onClick={() => openRecordPayment(due.member_id, selectedMonth, selectedYear)}
                          className="min-h-[44px] sm:min-h-[34px] px-3 text-[12px] font-semibold text-[#5B8DEF] bg-[#5B8DEF]/15 hover:bg-[#5B8DEF]/25 rounded-lg border border-[#5B8DEF]/35 transition-colors cursor-pointer whitespace-nowrap"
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
        </SpotCard>

        <SpotCard delay={0.2} pulseStamp={pulsedKeys.collected} className="lg:col-span-6 flex flex-col min-w-0">
          <div className="px-4 sm:px-5 py-4 border-b border-[#2A2F3A] flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-semibold text-[#EDEFF3]">
                Recent Member Payments ({recentPayments.length})
              </h3>
              <p className="text-[12px] text-[#9AA4B2]">Latest verified settlements</p>
            </div>

            <Link
              to="/admin/payment-history"
              className="text-[12px] font-medium text-[#5B8DEF] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>Full Ledger</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="flex-1 overflow-y-auto max-h-80 divide-y divide-[#2A2F3A]">
            {recentPayments.length === 0 ? (
              <div className="py-12 px-4 text-center text-[13px] text-[#9AA4B2]">
                No recent member payments recorded yet.
              </div>
            ) : (
              recentPayments.map((due) => (
                <div
                  key={due.id}
                  className="px-4 sm:px-5 py-3 flex items-center justify-between text-[13px] gap-3 hover:bg-[#1F232C]/60 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MemberAvatar
                      name={due.member?.full_name}
                      memberCode={due.member?.member_code}
                      src={due.member?.profile_image_url}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <Link
                        to={`/admin/members/${due.member_id}`}
                        className="font-medium text-[#EDEFF3] hover:text-[#5B8DEF] block truncate"
                      >
                        {due.member?.full_name || 'Member'}
                      </Link>
                      <span className="text-[12px] text-[#9AA4B2] truncate block">
                        <span className="font-mono">{due.member?.member_code}</span> ·{' '}
                        {getMonthName(due.month)} {due.year} ·{' '}
                        {due.paid_at ? formatDate(due.paid_at) : 'Paid'}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <span className="font-semibold text-[#3DD6C6] text-[14px] block">
                      +{formatBDT(due.amount_paid)}
                    </span>
                    {Number(due.fine_paid || 0) > 0 && (
                      <span className="text-[12px] text-[#D6AC62]">
                        +{formatBDT(due.fine_paid)} fine
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </SpotCard>
      </section>

      {canEditAdmin && (
        <>
          <RecordPaymentModal
            isOpen={recordPaymentModalOpen}
            onClose={() => {
              setRecordPaymentModalOpen(false);
              setPaymentModalPeriod(null);
            }}
            initialMemberId={selectedMemberForPayment}
            initialMonth={paymentModalPeriod?.month ?? selectedMonth}
            initialYear={paymentModalPeriod?.year ?? selectedYear}
          />
          <EditPaymentModal due={editingDue} onClose={() => setEditingDue(null)} />
        </>
      )}
    </PageTransition>
  );
};
