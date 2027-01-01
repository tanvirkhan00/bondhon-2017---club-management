import React, { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useClubData } from '../../hooks/useClubData';
import { useAuth } from '../../hooks/useAuth';
import { MonthlyDue } from '../../types';
import {
  FISCAL_YEARS,
  MONTH_NAMES,
  PAYMENT_METHOD_OPTIONS,
  formatBDT,
  formatDate,
  getMonthName,
  normalizePaymentMethod,
} from '../../utils/formatters';
import {
  buildMemberCompleteLedger,
  calculateDueBreakdown,
  computeDateGatedMemberEquity,
  FINE_PER_SHARE,
  isAfterMonthDeadline,
  MonthlyDueWithMeta,
} from '../../utils/fineCalculator';
import { KpiSparkCard } from '../../components/admin/analytics/DashboardAnalyticsWidgets';
import { MemberAvatar, SpotCard } from '../../components/admin/analytics/AnalyticsPrimitives';
import { FineTrendChart, FineTrendPoint, ProgressRingHero } from '../../components/admin/analytics/PageHeroWidgets';
import { useAdminRealtime } from '../../contexts/AdminRealtimeContext';
import { FinesAnalyticsCharts } from '../../components/AdminPageCharts';
import { Modal } from '../../components/ui/Modal';
import { PageTransition } from '../../components/ui/MotionPrimitives';
import {
  AlertTriangle,
  CheckCircle2,
  Search,
  PlusCircle,
  Users,
  Receipt,
  AlertCircle,
  Ban,
} from 'lucide-react';

type FineFilterStatus = 'all' | 'pending' | 'paid' | 'waived';

export const AdminFines: React.FC = () => {
  const {
    members,
    monthlyDues,
    clubProjects,
    selectedMonth,
    selectedYear,
    publicClubHighlights,
    memberFees,
    totalClubFineCollected,
    totalAdmissionFees,
    totalBankInterest,
    totalClubExpenses,
    totalBankCharges,
    realizedProjectNetPL,
    activeProjectsCapital,
    recordFinePayment,
    waiveMemberFine,
  } = useClubData();
  const { canEditAdmin } = useAuth();
  const { pulsedKeys } = useAdminRealtime();

  const [activeTab, setActiveTab] = useState<'sheet' | 'members'>('sheet');
  const [searchQuery, setSearchQuery] = useState('');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [fineStatusFilter, setFineStatusFilter] = useState<FineFilterStatus>('all');

  // Entry / Clear Fine Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [formMemberId, setFormMemberId] = useState<string>(members[0]?.id || '');
  const [formMonth, setFormMonth] = useState<number>(selectedMonth);
  const [formYear, setFormYear] = useState<number>(selectedYear);
  const [formFineDue, setFormFineDue] = useState<number>(50);
  const [formFinePaid, setFormFinePaid] = useState<number>(50);
  const [formClearPrincipal, setFormClearPrincipal] = useState<boolean>(true);
  const [formPrincipalPaid, setFormPrincipalPaid] = useState<number>(500);
  const [formPaidDate, setFormPaidDate] = useState<string>(
    new Date().toISOString().substring(0, 10)
  );
  const [formPaymentMethod, setFormPaymentMethod] = useState<string>('Cash');
  const [formNotes, setFormNotes] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const memberMap = useMemo(() => {
    const map = new Map<string, (typeof members)[number]>();
    members.forEach((m) => map.set(m.id, m));
    return map;
  }, [members]);

  // Complete ledgers across all active members
  const allEffectiveDues = useMemo<MonthlyDueWithMeta[]>(() => {
    const now = new Date();
    const list: MonthlyDueWithMeta[] = [];
    const seenMemberIds = new Set<string>();

    members.forEach((m) => {
      seenMemberIds.add(m.id);
      const realDues = monthlyDues.filter((d) => d.member_id === m.id);
      list.push(...buildMemberCompleteLedger(m, realDues, now));
    });

    monthlyDues.forEach((d) => {
      if (!seenMemberIds.has(d.member_id)) {
        list.push({ ...d, isVirtual: false });
      }
    });

    return list;
  }, [members, monthlyDues]);

  // All due rows with fine activity
  const fineRows = useMemo(() => {
    return allEffectiveDues
      .map((due) => {
        const mem = due.member || memberMap.get(due.member_id);
        const shares = mem?.shares_count || 1;
        const bd = calculateDueBreakdown(due, shares);
        const hasAnyFineContext =
          bd.fineDue > 0 || bd.finePaid > 0 || Boolean(due.fine_waived) || bd.isLate;
        return { due, member: mem, breakdown: bd, hasAnyFineContext };
      })
      .filter((item) => item.hasAnyFineContext)
      .sort((a, b) => b.due.year * 100 + b.due.month - (a.due.year * 100 + a.due.month));
  }, [allEffectiveDues, memberMap]);

  // Aggregate KPIs across all fine records
  const fineKpis = useMemo(() => {
    let totalFineCharged = 0;
    let totalFineCollected = 0;
    let totalFinePending = 0;
    let totalCombinedOutstanding = 0;
    let pendingFineCount = 0;

    allEffectiveDues.forEach((due) => {
      const mem = due.member || memberMap.get(due.member_id);
      const bd = calculateDueBreakdown(due, mem?.shares_count || 1);
      totalFineCharged += bd.fineDue;
      totalFineCollected += bd.finePaid;
      totalFinePending += bd.fineOutstanding;
      totalCombinedOutstanding += bd.totalOutstanding;
      if (bd.fineOutstanding > 0) pendingFineCount += 1;
    });

    return {
      totalFineCharged,
      totalFineCollected,
      totalFinePending,
      totalCombinedOutstanding,
      pendingFineCount,
    };
  }, [allEffectiveDues, memberMap]);

  // Real monthly fine sparkline series for selectedYear
  const fineSparklines = useMemo(() => {
    const charged = Array<number>(12).fill(0);
    const collected = Array<number>(12).fill(0);
    const pending = Array<number>(12).fill(0);
    const combined = Array<number>(12).fill(0);
    allEffectiveDues.forEach((due) => {
      if (due.year !== selectedYear || due.month < 1 || due.month > 12) return;
      const idx = due.month - 1;
      const mem = due.member || memberMap.get(due.member_id);
      const bd = calculateDueBreakdown(due, mem?.shares_count || 1);
      charged[idx] += bd.fineDue;
      collected[idx] += bd.finePaid;
      pending[idx] += bd.fineOutstanding;
      combined[idx] += bd.totalOutstanding;
    });
    return { charged, collected, pending, combined };
  }, [allEffectiveDues, memberMap, selectedYear]);

  // Chronological monthly fine trend across all active billing periods
  const fineTrendData = useMemo<FineTrendPoint[]>(() => {
    const map = new Map<string, FineTrendPoint>();
    allEffectiveDues.forEach((due) => {
      const mem = due.member || memberMap.get(due.member_id);
      const bd = calculateDueBreakdown(due, mem?.shares_count || 1);
      if (bd.fineDue <= 0 && bd.finePaid <= 0 && bd.fineOutstanding <= 0) return;
      const sortKey = `${due.year}-${String(due.month).padStart(2, '0')}`;
      const cur = map.get(sortKey) || {
        label: `${getMonthName(due.month).slice(0, 3)} ${String(due.year).slice(-2)}`,
        Charged: 0,
        Collected: 0,
        Pending: 0,
      };
      cur.Charged += bd.fineDue;
      cur.Collected += bd.finePaid;
      cur.Pending += bd.fineOutstanding;
      map.set(sortKey, cur);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);
  }, [allEffectiveDues, memberMap]);

  const totalActiveSharesSafe = Math.max(
    1,
    publicClubHighlights.totalActiveShares ||
      members
        .filter((m) => m.status === 'active')
        .reduce((sum, m) => sum + (m.shares_count || 1), 0)
  );
  const finePoolTotal = Math.max(fineKpis.totalFineCollected, totalClubFineCollected);
  const fineDividendPerShare = finePoolTotal / totalActiveSharesSafe;

  // Member-wise fine & due summary
  const memberFineSummaries = useMemo(() => {
    return members
      .map((m) => {
        const mDues = allEffectiveDues.filter((d) => d.member_id === m.id);
        let fineCharged = 0;
        let finePaid = 0;
        let finePending = 0;
        let principalPaid = 0;
        let principalPending = 0;
        let finedMonths = 0;

        mDues.forEach((d) => {
          const bd = calculateDueBreakdown(d, m.shares_count);
          fineCharged += bd.fineDue;
          finePaid += bd.finePaid;
          finePending += bd.fineOutstanding;
          principalPaid += bd.principalPaid;
          principalPending += bd.principalOutstanding;
          if (bd.fineDue > 0 || bd.finePaid > 0) finedMonths += 1;
        });

        const eq = computeDateGatedMemberEquity({
          memberId: m.id,
          memberCode: m.member_code,
          memberJoinDate: m.join_date,
          memberPrincipalPaid: principalPaid,
          memberOwnFinePaid: finePaid,
          memberShares: m.shares_count || 1,
          memberStatus: m.status,
          totalActiveShares: totalActiveSharesSafe,
          totalActiveMembers: members.filter((mem) => mem.status === 'active').length,
          cohorts: publicClubHighlights.shareCohorts,
          memberFees,
          projects: clubProjects,
          datedPoolEvents: publicClubHighlights.datedPoolEvents,
          totalFineCollected: finePoolTotal,
          totalAdmissionFees,
          totalBankInterest,
          totalClubExpenses,
          totalBankCharges,
          realizedProjectNetPL,
          activeProjectsCapital,
        });

        return {
          member: m,
          finedMonths,
          fineCharged,
          finePaid,
          finePending,
          principalPaid,
          principalPending,
          finePoolShare: eq.myFinePoolDividend,
          netFineImpact: eq.myNetFineImpact,
          totalOutstanding: principalPending + finePending,
        };
      })
      .filter((row) => {
        const q = searchQuery.toLowerCase().trim();
        if (!q) return true;
        return (
          row.member.full_name.toLowerCase().includes(q) ||
          row.member.member_code.toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          b.finePending - a.finePending ||
          b.finePaid - a.finePaid ||
          a.member.member_code.localeCompare(b.member.member_code)
      );
  }, [
    members,
    clubProjects,
    publicClubHighlights.datedPoolEvents,
    allEffectiveDues,
    searchQuery,
    totalActiveSharesSafe,
    finePoolTotal,
    totalAdmissionFees,
    totalBankInterest,
    totalClubExpenses,
    totalBankCharges,
    realizedProjectNetPL,
    activeProjectsCapital,
  ]);

  // Filtered ledger rows for Tab 1
  const filteredFineRows = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return fineRows.filter(({ due, member, breakdown }) => {
      const name = member?.full_name || '';
      const code = member?.member_code || '';
      const matchSearch =
        !q || name.toLowerCase().includes(q) || code.toLowerCase().includes(q);
      const matchYear = yearFilter === 'all' || due.year === Number(yearFilter);
      const matchMonth = monthFilter === 'all' || due.month === Number(monthFilter);

      let matchStatus = true;
      if (fineStatusFilter === 'pending') {
        matchStatus = breakdown.fineOutstanding > 0 && !due.fine_waived;
      } else if (fineStatusFilter === 'paid') {
        matchStatus = breakdown.finePaid > 0 && breakdown.fineOutstanding === 0;
      } else if (fineStatusFilter === 'waived') {
        matchStatus = Boolean(due.fine_waived);
      }

      return matchSearch && matchYear && matchMonth && matchStatus;
    });
  }, [fineRows, searchQuery, yearFilter, monthFilter, fineStatusFilter]);

  const years = useMemo(() => {
    const set = new Set<number>([...FISCAL_YEARS, new Date().getFullYear()]);
    monthlyDues.forEach((d) => {
      if (d.year > 2000) set.add(d.year);
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [monthlyDues]);

  // Sync modal defaults whenever member/month/year changes while modal is open
  useEffect(() => {
    if (!modalOpen || !formMemberId) return;
    const mem = members.find((m) => m.id === formMemberId);
    if (!mem) return;

    const existing = monthlyDues.find(
      (d) => d.member_id === formMemberId && d.month === formMonth && d.year === formYear
    );
    const shares = mem.shares_count || 1;
    const standardFine = shares * FINE_PER_SHARE;
    const principalDue = existing?.amount_due ?? mem.monthly_contribution ?? shares * 500;

    if (existing) {
      const bd = calculateDueBreakdown(existing, shares);
      const suggestedFine = bd.fineDue > 0 ? bd.fineDue : standardFine;
      setFormFineDue(suggestedFine);
      setFormFinePaid(suggestedFine);
      setFormPrincipalPaid(principalDue);
      setFormClearPrincipal(existing.status !== 'paid');
      setFormPaymentMethod(normalizePaymentMethod(existing.payment_method));
    } else {
      const isLate = isAfterMonthDeadline(formMonth, formYear);
      const suggestedFine = isLate ? standardFine : standardFine;
      setFormFineDue(suggestedFine);
      setFormFinePaid(suggestedFine);
      setFormPrincipalPaid(principalDue);
      setFormClearPrincipal(true);
      setFormPaymentMethod('Cash');
    }
  }, [modalOpen, formMemberId, formMonth, formYear, members, monthlyDues]);

  const openEntryModal = (memberId?: string, due?: MonthlyDue) => {
    setFeedback(null);
    if (due) {
      setFormMemberId(due.member_id);
      setFormMonth(due.month);
      setFormYear(due.year);
      setFormPaymentMethod(normalizePaymentMethod(due.payment_method));
    } else {
      setFormMemberId(memberId || members[0]?.id || '');
      setFormMonth(selectedMonth);
      setFormYear(selectedYear);
      setFormPaymentMethod('Cash');
    }
    setFormPaidDate(new Date().toISOString().substring(0, 10));
    setFormNotes('');
    setModalOpen(true);
  };

  const handleClearBothSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formMemberId) return;
    setSaving(true);
    setFeedback(null);

    const res = await recordFinePayment({
      memberId: formMemberId,
      month: formMonth,
      year: formYear,
      fineDue: Number(formFineDue),
      finePaid: Number(formFinePaid),
      clearPrincipal: formClearPrincipal,
      principalPaid: formClearPrincipal ? Number(formPrincipalPaid) : undefined,
      paidAt: formPaidDate ? new Date(formPaidDate).toISOString() : new Date().toISOString(),
      paymentMethod: formPaymentMethod,
      notes: formNotes.trim() || 'Fine & due settlement',
    });

    setSaving(false);
    if (res.success) {
      setFeedback({
        type: 'success',
        text: 'Fine and due settled successfully. Updated across all ledgers and member profiles.',
      });
      setTimeout(() => {
        setModalOpen(false);
        setFeedback(null);
      }, 1200);
    } else {
      setFeedback({
        type: 'error',
        text: res.error || 'Failed to save fine settlement.',
      });
    }
  };

  const handleQuickWaive = async (due: MonthlyDueWithMeta) => {
    await waiveMemberFine(due.id, {
      memberId: due.member_id,
      month: due.month,
      year: due.year,
    });
  };

  const selectedFormMember = members.find((m) => m.id === formMemberId);

  return (
    <PageTransition className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#DFE6F0] dark:border-[#233452]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F1B2E] dark:text-slate-100 flex items-center gap-2.5">
            <AlertTriangle className="w-6 h-6 text-[#D6AC62]" />
            <span>Fines &amp; Due Clearance</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#4E5E78] dark:text-slate-400 mt-0.5">
            ৳50/share late fine applies after the 12th of the following collection month
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          {canEditAdmin && (
            <button
              type="button"
              onClick={() => openEntryModal()}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Clear Fine / Due</span>
            </button>
          )}
        </div>
      </div>

      {/* Hero Chart: Pending vs Collected Fine Gauge */}
      <ProgressRingHero
        idSuffix="fines-gauge"
        badgeText="Fine Pool Health"
        title="Pending vs Collected Late Fines"
        subtitle="Real-time settlement ratio of assessed ৳50/share late fees across active shares"
        percentage={
          fineKpis.totalFineCollected + fineKpis.totalFinePending > 0
            ? Math.round(
                (fineKpis.totalFineCollected /
                  (fineKpis.totalFineCollected + fineKpis.totalFinePending)) *
                  100
              )
            : 100
        }
        centerLabel="Fines Collected"
        centerValue={fineKpis.totalFineCollected}
        centerSubtext={
          fineKpis.totalFinePending > 0
            ? `${formatBDT(fineKpis.totalFinePending)} pending`
            : 'All settled'
        }
        gradientColors={['#D6AC62', '#3DD6C6', '#5B8DEF']}
        pulseStamp={Math.max(pulsedKeys.collected, pulsedKeys.outstanding)}
        stats={[
          { label: 'Total Charged', value: formatBDT(fineKpis.totalFineCharged) },
          {
            label: 'Pending Fines',
            value: formatBDT(fineKpis.totalFinePending),
            tone: fineKpis.totalFinePending > 0 ? 'danger' : 'success',
          },
          { label: 'Dividend / Share', value: `+${formatBDT(fineDividendPerShare)}`, tone: 'brass' },
          {
            label: 'Waived Cycles',
            value: String(allEffectiveDues.filter((d) => Boolean(d.fine_waived)).length),
            tone: 'accent',
          },
        ]}
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiSparkCard
          label="Total Fines Charged"
          value={fineKpis.totalFineCharged}
          sublabel="৳50 per share late assessment"
          changeLabel={`${selectedYear}`}
          sparkData={fineSparklines.charged}
          sparkColor="#9B8CFF"
          positiveIsGood={false}
          delay={0.02}
          pulseStamp={pulsedKeys.outstanding}
        />
        <KpiSparkCard
          label="Fines Collected"
          value={fineKpis.totalFineCollected}
          sublabel="Settled into club treasury"
          sparkData={fineSparklines.collected}
          sparkColor="#3DD6C6"
          delay={0.05}
          pulseStamp={pulsedKeys.collected}
        />
        <KpiSparkCard
          label="Pending Fines"
          value={fineKpis.totalFinePending}
          sublabel={`${fineKpis.pendingFineCount} monthly entries due`}
          changeLabel={fineKpis.pendingFineCount === 0 ? 'Cleared' : `${fineKpis.pendingFineCount} due`}
          sparkData={fineSparklines.pending}
          sparkColor="#E5A84B"
          positiveIsGood={false}
          delay={0.08}
          pulseStamp={pulsedKeys.outstanding}
        />
        <KpiSparkCard
          label="Combined Outstanding"
          value={fineKpis.totalCombinedOutstanding}
          sublabel="Principal + unpaid late fines"
          sparkData={fineSparklines.combined}
          sparkColor="#F06A6A"
          positiveIsGood={false}
          delay={0.11}
          pulseStamp={pulsedKeys.outstanding}
        />
      </div>

      {/* Shared Fine Pool Pro-Rata Distribution Rule */}
      <SpotCard
        delay={0.09}
        pulseStamp={pulsedKeys.collected}
        className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs"
      >
        <div>
          <span className="font-bold text-[#0F1B2E] dark:text-[#EDEFF3] block">
            Shared Fine Pool Distribution (সকল শেয়ারহোল্ডারের মধ্যে সমবণ্টন)
          </span>
          <span className="text-[11px] text-[#4E5E78] dark:text-[#9AA4B2]">
            Collected fines are never credited to the payer&apos;s own principal; 100% is pooled and split proportionally across active shares.
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums shrink-0">
          <div>
            <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9AA4B2] block">
              Club Fine Pool
            </span>
            <span className="font-bold text-[#0F1B2E] dark:text-[#EDEFF3]">
              {formatBDT(finePoolTotal)} ÷ {totalActiveSharesSafe} sh
            </span>
          </div>
          <div className="pl-4 border-l border-[#DFE6F0] dark:border-[#2A2F3A]">
            <span className="text-[10px] font-sans text-[#92600A] dark:text-[#D6AC62] block">
              Dividend / Share
            </span>
            <span className="text-sm font-extrabold text-[#92600A] dark:text-[#D6AC62]">
              +{formatBDT(fineDividendPerShare)}
            </span>
          </div>
        </div>
      </SpotCard>

      {/* Fine Trend Area Chart */}
      <FineTrendChart
        data={fineTrendData}
        pulseStamp={Math.max(pulsedKeys.collected, pulsedKeys.outstanding)}
      />

      {/* Digital Charts: Fine Pool Donut & Top Member Fine Bars */}
      <FinesAnalyticsCharts
        totalCollected={fineKpis.totalFineCollected}
        totalPending={fineKpis.totalFinePending}
        totalWaivedCount={allEffectiveDues.filter((d) => Boolean(d.fine_waived)).length}
        memberFineRows={memberFineSummaries
          .map((r) => ({ code: r.member.member_code, Paid: r.finePaid, Pending: r.finePending }))
          .sort((a, b) => b.Paid + b.Pending - (a.Paid + a.Pending))}
        pulseStamp={Math.max(pulsedKeys.collected, pulsedKeys.outstanding)}
      />

      {/* View Tabs & Filters */}
      <div className="surface-card p-4 rounded-2xl space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex max-w-full overflow-x-auto p-1 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl self-start">
            <button
              type="button"
              onClick={() => setActiveTab('sheet')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'sheet'
                  ? 'bg-[#0F1B33] dark:bg-[#1D4ED8] text-white shadow-2xs'
                  : 'text-[#4E5E78] dark:text-slate-400 hover:text-[#0F1B2E] dark:hover:text-white'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Monthly Fines ({filteredFineRows.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('members')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'members'
                  ? 'bg-[#0F1B33] dark:bg-[#1D4ED8] text-white shadow-2xs'
                  : 'text-[#4E5E78] dark:text-slate-400 hover:text-[#0F1B2E] dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Member Summary</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-52">
              <Search className="w-3.5 h-3.5 text-[#4E5E78] absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search member name or code..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>

            {activeTab === 'sheet' && (
              <>
                <select
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden cursor-pointer"
                >
                  <option value="all" className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100">All Months</option>
                  {MONTH_NAMES.map((name, idx) => (
                    <option
                      key={`fine-m-${idx + 1}`}
                      value={String(idx + 1)}
                      className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100"
                    >
                      {name}
                    </option>
                  ))}
                </select>

                <select
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden cursor-pointer"
                >
                  <option value="all" className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100">All Years</option>
                  {years.map((y) => (
                    <option
                      key={`fine-y-${y}`}
                      value={String(y)}
                      className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100"
                    >
                      {y}
                    </option>
                  ))}
                </select>

                <select
                  value={fineStatusFilter}
                  onChange={(e) => setFineStatusFilter(e.target.value as FineFilterStatus)}
                  className="px-2.5 py-1.5 text-xs bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden cursor-pointer"
                >
                  <option value="all" className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100">All Statuses</option>
                  <option value="pending" className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100">Pending</option>
                  <option value="paid" className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100">Cleared</option>
                  <option value="waived" className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100">Waived</option>
                </select>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Tab 1: Monthly Fine & Due Clearance Sheet */}
      {activeTab === 'sheet' ? (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#EFF3F9] dark:bg-[#17243C] text-[#4E5E78] dark:text-slate-400 border-b border-[#DFE6F0] dark:border-[#233452]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Billing Cycle</th>
                  <th className="py-3 px-4 font-semibold">Member</th>
                  <th className="py-3 px-4 font-semibold text-right">Principal</th>
                  <th className="py-3 px-4 font-semibold text-right">Fine (৳50/share)</th>
                  <th className="py-3 px-4 font-semibold text-right">Fine Paid</th>
                  <th className="py-3 px-4 font-semibold text-right">Total Due</th>
                  <th className="py-3 px-4 font-semibold text-center">Status</th>
                  {canEditAdmin && <th className="py-3 px-4 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFE6F0] dark:divide-[#233452]">
                {filteredFineRows.length === 0 ? (
                  <tr>
                    <td colSpan={canEditAdmin ? 8 : 7} className="py-12 text-center text-[#4E5E78]">
                      No fine records match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredFineRows.map(({ due, member, breakdown }) => {
                    const isWaived = Boolean(due.fine_waived);
                    const isCleared = breakdown.isFullySettled;

                    return (
                      <tr
                        key={due.id}
                        className="hover:bg-[#EFF3F9]/65 dark:hover:bg-[#17243C]/65 transition-colors"
                      >
                        <td className="py-3 px-4 font-medium text-[#0F1B2E] dark:text-slate-100 whitespace-nowrap">
                          {getMonthName(due.month)} {due.year}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <MemberAvatar
                              name={member?.full_name}
                              memberCode={member?.member_code}
                              src={member?.profile_image_url}
                              size="xs"
                            />
                            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                              <span className="font-mono font-bold text-[#4E5E78] dark:text-slate-400">
                                {member?.member_code}
                              </span>
                              {member ? (
                                <Link
                                  to={`/admin/members/${member.id}`}
                                  className="font-semibold text-[#0F1B2E] dark:text-slate-100 hover:text-[#1D4ED8] dark:hover:text-[#60A5FA]"
                                >
                                  {member.full_name}
                                </Link>
                              ) : (
                                <span className="font-semibold text-[#0F1B2E] dark:text-slate-100">—</span>
                              )}
                              {breakdown.sharesCount > 1 && (
                                <span className="text-[11px] font-semibold text-[#92600A] dark:text-[#F0C56E] tabular-nums">
                                  · {breakdown.sharesCount} Shares
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          <span className="text-[#0F1B2E] dark:text-slate-200">
                            {formatBDT(breakdown.principalDue)}
                          </span>
                          <span className="block text-[10px] text-[#0369A1] dark:text-[#38BDF8]">
                            Paid: {formatBDT(breakdown.principalPaid)}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#92600A] dark:text-[#F0C56E]">
                          {formatBDT(breakdown.fineDue)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#0369A1] dark:text-[#38BDF8]">
                          {formatBDT(breakdown.finePaid)}
                          {due.fine_paid_at && (
                            <span className="block text-[10px] text-[#4E5E78] font-normal">
                              {formatDate(due.fine_paid_at)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400">
                          {breakdown.totalOutstanding > 0 ? formatBDT(breakdown.totalOutstanding) : '৳0'}
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          {isWaived ? (
                            <span className="inline-flex px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#17243C] text-[#4E5E78] dark:text-slate-300 border border-[#DFE6F0] dark:border-[#233452] text-[11px] font-semibold">
                              Waived
                            </span>
                          ) : isCleared ? (
                            <span className="inline-flex px-2 py-0.5 rounded-md bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] border border-[#1D4ED8]/25 dark:border-[#60A5FA]/35 text-[11px] font-semibold">
                              Cleared
                            </span>
                          ) : (
                            <span className="inline-flex px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 text-[11px] font-semibold">
                              Due
                            </span>
                          )}
                        </td>
                        {canEditAdmin && (
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEntryModal(due.member_id, due)}
                                className="px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8] dark:text-[#60A5FA] bg-[#1D4ED8]/10 hover:bg-[#1D4ED8]/15 rounded-lg border border-[#1D4ED8]/25 dark:border-[#60A5FA]/35 transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>{isCleared ? 'Update' : 'Settle'}</span>
                              </button>
                              {!isWaived && breakdown.fineOutstanding > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleQuickWaive(due)}
                                  className="px-2 py-1 text-[11px] font-semibold text-[#4E5E78] hover:text-[#92600A] bg-[#EFF3F9] hover:bg-[#D6AC62]/15 dark:bg-[#17243C] rounded-lg border border-[#DFE6F0] dark:border-[#233452] transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                  title="Waive Fine"
                                >
                                  <Ban className="w-3 h-3" />
                                  <span>Waive</span>
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Tab 2: Member-Wise Fine Summary */
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#EFF3F9] dark:bg-[#17243C] text-[#4E5E78] dark:text-slate-400 border-b border-[#DFE6F0] dark:border-[#233452]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Code</th>
                  <th className="py-3 px-4 font-semibold">Member</th>
                  <th className="py-3 px-4 font-semibold text-center">Shares</th>
                  <th className="py-3 px-4 font-semibold text-center">Fined Months</th>
                  <th className="py-3 px-4 font-semibold text-right">Fines Charged</th>
                  <th className="py-3 px-4 font-semibold text-right">Fines Paid (to Pool)</th>
                  <th className="py-3 px-4 font-semibold text-right">Pool Dividend</th>
                  <th className="py-3 px-4 font-semibold text-right">Pending Fines</th>
                  <th className="py-3 px-4 font-semibold text-right">Total Due (Incl. Fine)</th>
                  {canEditAdmin && <th className="py-3 px-4 font-semibold text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFE6F0] dark:divide-[#233452]">
                {memberFineSummaries.map((row) => (
                  <tr
                    key={row.member.id}
                    className="hover:bg-[#EFF3F9]/65 dark:hover:bg-[#17243C]/65 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-bold text-[#4E5E78] dark:text-slate-300">
                      {row.member.member_code}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#0F1B2E] dark:text-slate-100">
                      <Link
                        to={`/admin/members/${row.member.id}`}
                        className="inline-flex items-center gap-2 hover:text-[#1D4ED8] dark:hover:text-[#60A5FA]"
                      >
                        <MemberAvatar
                          name={row.member.full_name}
                          memberCode={row.member.member_code}
                          src={row.member.profile_image_url}
                          size="xs"
                        />
                        <span>{row.member.full_name}</span>
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-center font-mono tabular-nums">
                      {row.member.shares_count} ({formatBDT(row.member.shares_count * FINE_PER_SHARE)}/mo)
                    </td>
                    <td className="py-3 px-4 text-center font-mono tabular-nums">
                      {row.finedMonths}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F1B2E] dark:text-slate-200">
                      {formatBDT(row.fineCharged)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#0369A1] dark:text-[#38BDF8]">
                      {formatBDT(row.finePaid)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 block">
                        +{formatBDT(row.finePoolShare)}
                      </span>
                      <span
                        className={`text-[10px] block ${
                          row.netFineImpact >= 0
                            ? 'text-emerald-600/80 dark:text-emerald-400/80'
                            : 'text-[#4E5E78] dark:text-slate-400'
                        }`}
                      >
                        Net {row.netFineImpact >= 0 ? '+' : '-'}
                        {formatBDT(Math.abs(row.netFineImpact))}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#92600A] dark:text-[#F0C56E]">
                      {row.finePending > 0 ? formatBDT(row.finePending) : '৳0'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400">
                      {row.totalOutstanding > 0 ? formatBDT(row.totalOutstanding) : '৳0'}
                    </td>
                    {canEditAdmin && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEntryModal(row.member.id)}
                          className="px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8] dark:text-[#60A5FA] bg-[#1D4ED8]/10 hover:bg-[#1D4ED8]/15 rounded-lg border border-[#1D4ED8]/25 dark:border-[#60A5FA]/35 cursor-pointer whitespace-nowrap"
                        >
                          + Clear / Record
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Fine Payment & Due Clearance Modal */}
      {canEditAdmin && (
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Clear Fine & Due"
        subtitle="Settle outstanding late fee and monthly contribution"
        icon={<AlertTriangle className="w-4 h-4" />}
        lottieSrc="/lottie/fine-clear.json"
        lottieSuccess={feedback?.type === 'success'}
        lottieSpeed={saving ? 1.35 : 1}
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          {feedback && (
            <div
              className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
                feedback.type === 'success'
                  ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] border-[#1D4ED8]/25 dark:border-[#60A5FA]/35'
                  : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <form onSubmit={handleClearBothSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                Member
              </label>
              <select
                required
                value={formMemberId}
                onChange={(e) => setFormMemberId(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-xs sm:text-sm text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8] cursor-pointer"
              >
                {members.map((m) => (
                  <option
                    key={m.id}
                    value={m.id}
                    className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100"
                  >
                    {m.member_code} - {m.full_name} ({m.shares_count} share{m.shares_count > 1 ? 's' : ''} · ৳
                    {m.shares_count * FINE_PER_SHARE} fine)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                  Billing Month
                </label>
                <select
                  value={formMonth}
                  onChange={(e) => setFormMonth(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8] cursor-pointer"
                >
                  {MONTH_NAMES.map((name, idx) => (
                    <option
                      key={idx + 1}
                      value={idx + 1}
                      className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100"
                    >
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                  Year
                </label>
                <select
                  value={formYear}
                  onChange={(e) => setFormYear(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono tabular-nums text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8] cursor-pointer"
                >
                  {FISCAL_YEARS.map((yr) => (
                    <option
                      key={yr}
                      value={yr}
                      className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100"
                    >
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Fine Amounts */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                  Fine Due (৳)
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={formFineDue}
                  onChange={(e) => setFormFineDue(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono tabular-nums text-sm text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                  Fine Paid (৳)
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={formFinePaid}
                  onChange={(e) => setFormFinePaid(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono tabular-nums text-sm font-bold text-[#0369A1] dark:text-[#38BDF8] focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>
            </div>

            {/* Principal clearance toggle */}
            <div className="p-3.5 bg-[#EFF3F9] dark:bg-[#17243C] rounded-xl border border-[#DFE6F0] dark:border-[#233452] space-y-2">
              <label className="flex items-center gap-2 font-semibold text-[#0F1B2E] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formClearPrincipal}
                  onChange={(e) => setFormClearPrincipal(e.target.checked)}
                  className="rounded border-[#DFE6F0] text-[#1D4ED8] accent-[#1D4ED8] dark:accent-[#60A5FA] focus:ring-[#1D4ED8]"
                />
                <span>
                  Also mark monthly principal as paid (
                  {formatBDT(selectedFormMember?.monthly_contribution || 500)})
                </span>
              </label>

              {formClearPrincipal && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[#4E5E78]">Principal Paid (৳):</span>
                  <input
                    type="number"
                    min={0}
                    value={formPrincipalPaid}
                    onChange={(e) => setFormPrincipalPaid(Number(e.target.value))}
                    className="w-32 px-2.5 py-1.5 bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] rounded-lg font-mono tabular-nums text-xs text-right font-bold"
                  />
                </div>
              )}

              <div className="pt-1.5 border-t border-[#DFE6F0] dark:border-[#233452] flex justify-between text-[11px] font-bold">
                <span>Total Payment (Principal + Fine):</span>
                <span className="text-[#0369A1] dark:text-[#38BDF8] font-mono tabular-nums">
                  {formatBDT(
                    (formClearPrincipal ? Number(formPrincipalPaid) : 0) + Number(formFinePaid)
                  )}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                  Payment Date
                </label>
                <input
                  type="date"
                  required
                  value={formPaidDate}
                  onChange={(e) => setFormPaidDate(e.target.value)}
                  className="w-full px-3 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                  Method
                </label>
                <select
                  value={formPaymentMethod}
                  onChange={(e) => setFormPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8] cursor-pointer"
                >
                  {PAYMENT_METHOD_OPTIONS.map((opt) => (
                    <option
                      key={opt}
                      value={opt}
                      className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100"
                    >
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                Notes
              </label>
              <input
                type="text"
                placeholder="Cash / bKash / Nagad / Rocket / Reference"
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                className="w-full px-3 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#DFE6F0] dark:border-[#233452]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-[#4E5E78] hover:bg-slate-100 dark:hover:bg-[#17243C] rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl shadow-xs disabled:opacity-50 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Confirm Settlement'}</span>
              </button>
            </div>
          </form>
        </div>
      </Modal>
      )}
    </PageTransition>
  );
};
