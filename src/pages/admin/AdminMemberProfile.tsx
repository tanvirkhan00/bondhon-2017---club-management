import React, { useMemo, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useClubData } from '../../hooks/useClubData';
import { MonthlyDue } from '../../types';
import { FISCAL_YEARS, formatBDT, formatDate, getMonthName } from '../../utils/formatters';
import {
  buildMemberCompleteLedger,
  calculateDueBreakdown,
  computeMemberFinancialSummary,
  computeDateGatedMemberEquity,
  MonthlyDueWithMeta,
} from '../../utils/fineCalculator';
import { StatusBadge } from '../../components/StatusBadge';
import { KpiSparkCard } from '../../components/admin/analytics/DashboardAnalyticsWidgets';
import { MemberAvatar, SpotCard } from '../../components/admin/analytics/AnalyticsPrimitives';
import {
  MemberMonthHeatmap,
  MemberPaymentTimeline,
  ProgressRingHero,
} from '../../components/admin/analytics/PageHeroWidgets';
import { useAdminRealtime } from '../../contexts/AdminRealtimeContext';
import { MemberProfileGreetingHero } from '../../components/MemberProfileGreetingHero';
import { MemberAnalyticsChart } from '../../components/MemberAnalyticsChart';
import { MemberProfileEquityDonut } from '../../components/AdminPageCharts';
import { PageTransition } from '../../components/ui/MotionPrimitives';
import { RecordPaymentModal } from '../../components/RecordPaymentModal';
import { EditPaymentModal } from '../../components/EditPaymentModal';
import { PaymentReceiptModal } from '../../components/PaymentReceiptModal';
import { MemberDocumentsCard } from '../../components/MemberDocumentsCard';
import { ShareTranchesCard } from '../../components/ShareTranchesCard';
import {
  ArrowLeft,
  Edit2,
  Trash2,
  PlusCircle,
  Download,
  ShieldCheck,
  Receipt,
  ImageDown,
} from 'lucide-react';
import { downloadClubTablePdf } from '../../utils/reportPdfGenerator';
import { buildPaymentReceiptPayload, downloadPaymentReceiptImage } from '../../utils/receiptGenerator';
import { useAuth } from '../../hooks/useAuth';
import crestImage from '../../assets/images/bondhon_club_crest_1793703027252.jpg';

export const AdminMemberProfile: React.FC = () => {
  const { memberId } = useParams<{ memberId: string }>();
  const navigate = useNavigate();
  const {
    members,
    monthlyDues,
    clubProjects,
    deleteDueRecord,
    myMemberRecord,
    publicClubHighlights,
    memberFees,
    totalClubFineCollected,
    totalAdmissionFees,
    totalBankInterest,
    totalClubExpenses,
    totalBankCharges,
    realizedProjectNetPL,
    activeProjectsCapital,
  } = useClubData();
  const { profile, canEditAdmin } = useAuth();
  const { pulsedKeys } = useAdminRealtime();

  const [yearFilter, setYearFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [editDue, setEditDue] = useState<MonthlyDue | null>(null);
  const [receiptDue, setReceiptDue] = useState<MonthlyDue | null>(null);
  const [recordTarget, setRecordTarget] = useState<{ month?: number; year?: number } | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const member = useMemo(
    () => members.find((m) => m.id === memberId) || members[0] || null,
    [members, memberId]
  );

  const memberRealDues = useMemo(() => {
    if (!member) return [];
    return monthlyDues.filter((d) => d.member_id === member.id);
  }, [monthlyDues, member]);

  const completeLedger = useMemo<MonthlyDueWithMeta[]>(() => {
    if (!member) return [];
    return buildMemberCompleteLedger(member, memberRealDues, new Date());
  }, [member, memberRealDues]);

  const summary = useMemo(() => {
    if (!member) return null;
    return computeMemberFinancialSummary(member, memberRealDues, new Date());
  }, [member, memberRealDues]);

  const totalActiveSharesSafe = Math.max(1, publicClubHighlights.totalActiveShares || 34);
  const memberEquity = useMemo(() => {
    if (!member || !summary) return null;
    return computeDateGatedMemberEquity({
      memberId: member.id,
      memberCode: member.member_code,
      memberJoinDate: member.join_date,
      memberPrincipalPaid: summary.totalPaid,
      memberOwnFinePaid: summary.totalFinePaid,
      memberShares: member.shares_count || 1,
      memberStatus: member.status,
      totalActiveShares: totalActiveSharesSafe,
      totalActiveMembers: members.filter((m) => m.status === 'active').length,
      cohorts: publicClubHighlights.shareCohorts,
      memberFees,
      projects: clubProjects,
      datedPoolEvents: publicClubHighlights.datedPoolEvents,
      totalFineCollected: totalClubFineCollected,
      totalAdmissionFees,
      totalBankInterest,
      totalClubExpenses,
      totalBankCharges,
      realizedProjectNetPL,
      activeProjectsCapital,
    });
  }, [
    member,
    summary,
    members,
    memberFees,
    clubProjects,
    publicClubHighlights.shareCohorts,
    publicClubHighlights.datedPoolEvents,
    totalActiveSharesSafe,
    totalClubFineCollected,
    totalAdmissionFees,
    totalBankInterest,
    totalClubExpenses,
    totalBankCharges,
    realizedProjectNetPL,
    activeProjectsCapital,
  ]);

  const years = useMemo(() => {
    const set = new Set<number>(FISCAL_YEARS);
    completeLedger.forEach((d) => set.add(d.year));
    return Array.from(set).sort((a, b) => b - a);
  }, [completeLedger]);

  const filteredLedger = useMemo(() => {
    return completeLedger.filter((d) => {
      const matchYear = yearFilter === 'all' || d.year === Number(yearFilter);
      const matchStatus = statusFilter === 'all' || d.status === statusFilter;
      return matchYear && matchStatus;
    });
  }, [completeLedger, yearFilter, statusFilter]);

  const profileAnalytics = useMemo(() => {
    const shares = member?.shares_count || 1;
    const recent12 = completeLedger
      .slice()
      .sort((a, b) => a.year * 100 + a.month - (b.year * 100 + b.month))
      .slice(-12);

    const paidSeries = recent12.map((d) => Number(d.amount_paid || 0));
    const dueSeries = recent12.map((d) => calculateDueBreakdown(d, shares).totalOutstanding);
    const fineSeries = recent12.map((d) => calculateDueBreakdown(d, shares).finePaid);
    const totalEligibleDue = completeLedger.reduce(
      (sum, d) => sum + calculateDueBreakdown(d, shares).principalDue,
      0
    );
    const totalPaidPrincipal = summary?.totalPaid || 0;
    const progressPct =
      totalEligibleDue > 0 ? Math.min(100, Math.round((totalPaidPrincipal / totalEligibleDue) * 100)) : 0;

    return {
      paidSeries: paidSeries.length > 0 ? paidSeries : [0],
      dueSeries: dueSeries.length > 0 ? dueSeries : [0],
      fineSeries: fineSeries.length > 0 ? fineSeries : [0],
      totalEligibleDue,
      progressPct,
    };
  }, [completeLedger, member, summary]);

  if (!member || !summary) {
    return (
      <div className="surface-card p-8 rounded-2xl text-center space-y-3">
        <p className="text-sm font-semibold text-[#0F1B2E] dark:text-slate-200">
          Member record not found.
        </p>
        <Link
          to="/admin/members"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Member Directory</span>
        </Link>
      </div>
    );
  }

  const handleExportStatement = () => {
    downloadClubTablePdf({
      filename: `${member.member_code}_${member.full_name.replace(/\s+/g, '_')}_Statement.pdf`,
      title: `Member Ledger Statement: ${member.full_name} (${member.member_code})`,
      subtitle: `${member.designation || 'Member'} · ${member.shares_count} Share(s) · BDT ${member.monthly_contribution}/mo`,
      orientation: 'landscape',
      kpis: [
        { label: 'Total Paid', value: `BDT ${Math.round(summary.totalPaid).toLocaleString('en-US')}` },
        { label: 'Total Fines Paid', value: `BDT ${Math.round(summary.totalFinePaid).toLocaleString('en-US')}` },
        { label: 'Outstanding', value: `BDT ${Math.round(summary.totalOutstanding).toLocaleString('en-US')}` },
        { label: 'Paid Months', value: `${summary.totalPaidMonths} mos` },
      ],
      columns: [
        { header: 'Billing Cycle', weight: 1.4, align: 'left' },
        { header: 'Due (BDT)', weight: 1.1, align: 'right', mono: true },
        { header: 'Paid (BDT)', weight: 1.1, align: 'right', mono: true },
        { header: 'Fine Due', weight: 1.0, align: 'right', mono: true },
        { header: 'Fine Paid', weight: 1.0, align: 'right', mono: true },
        { header: 'Outstanding', weight: 1.2, align: 'right', mono: true },
        { header: 'Status', weight: 0.9, align: 'center' },
        { header: 'Payment Date', weight: 1.1, align: 'left', mono: true },
      ],
      rows: filteredLedger.map((d) => {
        const bd = calculateDueBreakdown(d, member.shares_count);
        return [
          `${getMonthName(d.month)} ${d.year}`,
          `BDT ${Math.round(bd.principalDue).toLocaleString('en-US')}`,
          `BDT ${Math.round(bd.principalPaid).toLocaleString('en-US')}`,
          bd.fineDue > 0 ? `BDT ${Math.round(bd.fineDue).toLocaleString('en-US')}` : '-',
          bd.finePaid > 0 ? `BDT ${Math.round(bd.finePaid).toLocaleString('en-US')}` : '-',
          bd.totalOutstanding > 0 ? `BDT ${Math.round(bd.totalOutstanding).toLocaleString('en-US')}` : '-',
          d.status.toUpperCase(),
          d.paid_at ? formatDate(d.paid_at) : 'Unpaid',
        ];
      }),
    });
  };

  return (
    <PageTransition className="space-y-6">
      {/* Top Bar Navigation & Quick Member Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DFE6F0] dark:border-[#233452]">
        <div className="flex items-center gap-2.5 flex-wrap min-w-0">
          <Link
            to="/admin/members"
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-semibold text-[#0F1B2E] dark:text-slate-200 bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] rounded-xl hover:bg-[#EFF3F9] dark:hover:bg-[#17243C] transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Directory</span>
          </Link>

          <select
            value={member.id}
            onChange={(e) => navigate(`/admin/members/${e.target.value}`)}
            className="w-full sm:w-auto max-w-full min-w-0 min-h-[40px] px-3 py-2 text-xs font-semibold bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-slate-100 cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
          >
            {members.map((m) => (
              <option
                key={m.id}
                value={m.id}
                className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100"
              >
                {m.member_code} — {m.full_name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportStatement}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[#0F1B2E] dark:text-slate-200 bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] hover:bg-[#EFF3F9] dark:hover:bg-[#17243C] rounded-xl cursor-pointer transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>

          {canEditAdmin && (
            <button
              type="button"
              onClick={() => setRecordTarget({})}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl shadow-xs cursor-pointer transition-colors whitespace-nowrap"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Record Payment</span>
            </button>
          )}
        </div>
      </div>

      {/* Hero Chart: Payment Progress Ring */}
      <ProgressRingHero
        idSuffix={`member-${member.id}`}
        badgeText={`${member.member_code} · ${member.designation || 'Member'}`}
        title={member.full_name}
        subtitle={`Joined ${formatDate(member.join_date)} · ${member.shares_count || 1} share${
          (member.shares_count || 1) > 1 ? 's' : ''
        } (${formatBDT(summary.monthlyContribution)}/mo)`}
        percentage={profileAnalytics.progressPct}
        centerLabel="Principal Paid"
        centerValue={summary.totalPaid}
        centerSubtext={`${profileAnalytics.progressPct}% cleared`}
        pulseStamp={Math.max(pulsedKeys.collected, pulsedKeys.outstanding)}
        stats={[
          { label: 'Eligible Due', value: formatBDT(profileAnalytics.totalEligibleDue) },
          {
            label: 'Outstanding',
            value: formatBDT(summary.totalOutstanding),
            tone: summary.totalOutstanding > 0 ? 'danger' : 'success',
          },
          { label: 'Paid Months', value: `${summary.totalPaidMonths} / ${completeLedger.length}`, tone: 'accent' },
          {
            label: 'Last Payment',
            value: summary.lastPaymentDate ? formatDate(summary.lastPaymentDate) : 'None',
            tone: 'brass',
          },
        ]}
        rightSlot={
          <div className="flex flex-col items-center gap-2">
            <MemberAvatar
              name={member.full_name}
              memberCode={member.member_code}
              src={member.profile_image_url}
              size="md"
              className="w-16 h-16 text-lg border-2 border-[#D6AC62]/50"
            />
            <StatusBadge status={summary.currentStatus} size="sm" />
          </div>
        }
      />

      {/* Real-Time Animated KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiSparkCard
          label="Total Paid"
          value={summary.totalPaid}
          sublabel={`${summary.totalPaidMonths} months cleared`}
          changeLabel={`${profileAnalytics.progressPct}%`}
          sparkData={profileAnalytics.paidSeries}
          sparkColor="#3DD6C6"
          delay={0.02}
          pulseStamp={pulsedKeys.collected}
        />
        <KpiSparkCard
          label="Total Outstanding"
          value={summary.totalOutstanding}
          sublabel={`Principal ${formatBDT(summary.principalOutstanding)} · Fine ${formatBDT(summary.totalFinePending)}`}
          changeLabel={summary.unpaidMonthsCount === 0 ? 'Settled' : `${summary.unpaidMonthsCount} mos`}
          sparkData={profileAnalytics.dueSeries}
          sparkColor="#F06A6A"
          positiveIsGood={false}
          delay={0.05}
          pulseStamp={pulsedKeys.outstanding}
        />
        <KpiSparkCard
          label="Fines Paid"
          value={summary.totalFinePaid}
          sublabel={`Total charged: ${formatBDT(summary.totalFineCharged)}`}
          changeLabel={summary.totalFinePending > 0 ? `${formatBDT(summary.totalFinePending)} due` : 'Cleared'}
          sparkData={profileAnalytics.fineSeries}
          sparkColor="#D6AC62"
          delay={0.08}
          pulseStamp={pulsedKeys.collected}
        />
        <SpotCard
          delay={0.11}
          pulseStamp={Math.max(pulsedKeys.collected, pulsedKeys.members)}
          className="p-4 sm:p-5 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-[12px] font-medium text-[#9AA4B2]">
              Account Status
            </span>
            <div className="w-8 h-8 rounded-lg border border-[#2A2F3A] bg-[#1F232C] text-[#5B8DEF] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <StatusBadge status={summary.currentStatus} />
            {memberEquity && (
              <span className="text-[13px] font-semibold font-mono text-[#3DD6C6] tabular-nums">
                {formatBDT(memberEquity.myTotalEquityBalance)}
              </span>
            )}
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#2A2F3A] text-[12px] text-[#9AA4B2] tabular-nums">
            Last payment: {summary.lastPaymentDate ? formatDate(summary.lastPaymentDate) : 'None'}
          </div>
        </SpotCard>
      </div>

      {/* Personalized Greeting & Member Identity Details */}
      <MemberProfileGreetingHero
        member={member}
        monthlyContribution={summary.monthlyContribution}
        showEmail
        showPrivateDob
      />

      {/* Interactive Month-by-Month Payment Heatmap */}
      <MemberMonthHeatmap
        ledger={completeLedger}
        sharesCount={member.shares_count || 1}
        canEditAdmin={canEditAdmin}
        pulseStamp={Math.max(pulsedKeys.collected, pulsedKeys.outstanding)}
        onSelectCycle={(entry) => {
          if (!canEditAdmin) return;
          if (entry.isVirtual) {
            setRecordTarget({ month: entry.month, year: entry.year });
          } else {
            setEditDue(entry);
          }
        }}
      />

      {/* Share-Proportional Fine Pool & Join-Date Cohort Equity Valuation */}
      {memberEquity && (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
          <SpotCard
            delay={0.08}
            pulseStamp={Math.max(pulsedKeys.collected, pulsedKeys.projects, pulsedKeys.bank)}
            className="xl:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#DFE6F0] dark:border-[#233452]">
              <div className="min-w-0">
                <h2 className="text-xs sm:text-sm font-bold text-[#0F1B2E] dark:text-[#F3F6FC]">
                  Share Equity &amp; Cohort-Gated Valuation
                </h2>
                <p className="text-[11px] text-[#4E5E78] dark:text-[#9BB0CD]">
                  Eligible from {memberEquity.memberJoinDate} ({memberEquity.effectiveShares}/{memberEquity.totalActiveShares} active shares) · Pre-join projects &amp; P&amp;L excluded
                </p>
              </div>
              <div className="text-right font-mono tabular-nums shrink-0">
                <span className="text-[10px] font-sans uppercase tracking-wider text-[#4E5E78] dark:text-[#9BB0CD] block">
                  Net Share Equity
                </span>
                <span className="text-base sm:text-lg font-extrabold text-[#0369A1] dark:text-[#38BDF8]">
                  {formatBDT(memberEquity.myTotalEquityBalance)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs font-mono tabular-nums">
              <div className="p-2.5 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C]/80 border border-[#DFE6F0] dark:border-[#233452]">
                <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                  Own Principal
                </span>
                <span className="font-bold text-[#0F1B2E] dark:text-slate-100">
                  {formatBDT(memberEquity.myPrincipalEquity)}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C]/80 border border-[#DFE6F0] dark:border-[#233452]">
                <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                  + Fines &amp; Fees Pool
                </span>
                <span className="font-bold text-[#92600A] dark:text-[#F0C56E]">
                  +{formatBDT(memberEquity.myFinePoolDividend + memberEquity.myAdmissionFeeDividend)}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C]/80 border border-[#DFE6F0] dark:border-[#233452]">
                <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                  + Interest &amp; P&amp;L
                </span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {memberEquity.myInterestDividend + memberEquity.myProjectPLShare >= 0 ? '+' : '-'}
                  {formatBDT(Math.abs(memberEquity.myInterestDividend + memberEquity.myProjectPLShare))}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C]/80 border border-[#DFE6F0] dark:border-[#233452]">
                <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                  − Exp &amp; Bank Fees
                </span>
                <span className="font-bold text-rose-600 dark:text-rose-400">
                  -{formatBDT(memberEquity.myExpenseAndFeeShare)}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C]/80 border border-[#DFE6F0] dark:border-[#233452]">
                <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                  Active Project Cap.
                </span>
                <span className="font-bold text-[#0F1B2E] dark:text-slate-200">
                  {formatBDT(memberEquity.myActiveProjectAllocation)}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C]/80 border border-[#DFE6F0] dark:border-[#233452]">
                <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                  Liquid Cash Share
                </span>
                <span className="font-bold text-[#0369A1] dark:text-[#38BDF8]">
                  {formatBDT(memberEquity.myLiquidEquityBalance)}
                </span>
              </div>
            </div>

            {memberEquity.isCohortRestricted && (
              <div className="px-3 py-2 rounded-xl bg-[#D6AC62]/10 border border-[#D6AC62]/30 text-[11px] text-[#92600A] dark:text-[#F0C56E]">
                {memberEquity.hasShareIncrease
                  ? `Per-tranche cohort active: +${memberEquity.totalIncreasedShares} added share(s) effective ${memberEquity.latestIncreaseDate} — excluded from prior projects' profit/loss, interest & expenses.`
                  : `Join-date rule active (${memberEquity.memberJoinDate}): Excluded ${memberEquity.excludedProjectsCount} pre-join project(s) totaling ${formatBDT(memberEquity.excludedInvestmentsCost)} in historical cost.`}
              </div>
            )}
          </SpotCard>

          <div className="xl:col-span-5 min-w-0">
            <MemberProfileEquityDonut equity={memberEquity} />
          </div>
        </section>
      )}

      {/* Professional Share & Name Ownership History Timeline */}
      {memberEquity && (
        <ShareTranchesCard
          equity={memberEquity}
          totalShares={member.shares_count || 1}
          memberStatus={member.status}
        />
      )}

      {/* Interactive Member Profile Analytics */}
      <MemberAnalyticsChart
        member={member}
        ledger={completeLedger}
        summary={summary}
      />

      {/* Chronological Real Payment Timeline */}
      <MemberPaymentTimeline
        dues={memberRealDues}
        sharesCount={member.shares_count || 1}
        canEditAdmin={canEditAdmin}
        pulseStamp={pulsedKeys.collected}
        onOpenReceipt={(d) => setReceiptDue(d)}
        onEditDue={(d) => setEditDue(d)}
      />

      {/* Filters & Month-by-Month Ledger */}
      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#DFE6F0] dark:border-[#233452] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#0F1B2E] dark:text-slate-100">
              Complete Monthly Ledger ({filteredLedger.length})
            </h2>
            <p className="text-[11px] text-[#4E5E78] dark:text-slate-400">
              {canEditAdmin
                ? 'Audit, edit, or record entries for any billing cycle'
                : 'Read-only audit of monthly contributions, fines, and official receipts'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden cursor-pointer"
            >
              <option value="all" className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100">All Years</option>
              {years.map((y) => (
                <option key={y} value={String(y)} className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100">
                  {y}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden cursor-pointer"
            >
              <option value="all" className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100">All Status</option>
              <option value="paid" className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100">Paid</option>
              <option value="partial" className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100">Partial</option>
              <option value="unpaid" className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100">Unpaid</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#EFF3F9] dark:bg-[#17243C] text-[#4E5E78] dark:text-slate-400 border-b border-[#DFE6F0] dark:border-[#233452]">
              <tr>
                <th className="py-3 px-4 font-semibold">Billing Cycle</th>
                <th className="py-3 px-4 font-semibold text-right">Due (৳)</th>
                <th className="py-3 px-4 font-semibold text-right">Fine (৳)</th>
                <th className="py-3 px-4 font-semibold text-right">Paid (৳)</th>
                <th className="py-3 px-4 font-semibold text-right">Outstanding (৳)</th>
                <th className="py-3 px-4 font-semibold text-center">Status</th>
                <th className="py-3 px-4 font-semibold">Payment Date</th>
                <th className="py-3 px-4 font-semibold text-right">{canEditAdmin ? 'Actions' : 'Receipt'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE6F0] dark:divide-[#233452]">
              {filteredLedger.map((d) => {
                const bd = calculateDueBreakdown(d, member.shares_count);
                const isDeleting = deleteConfirmId === d.id;

                return (
                  <tr
                    key={d.id}
                    className={`hover:bg-[#EFF3F9]/65 dark:hover:bg-[#17243C]/65 transition-colors ${
                      d.isVirtual ? 'bg-rose-50/30 dark:bg-rose-950/10' : ''
                    }`}
                  >
                    <td className="py-3 px-4 font-medium text-[#0F1B2E] dark:text-slate-100 whitespace-nowrap">
                      <span>{getMonthName(d.month)} {d.year}</span>
                      {d.notes && (
                        <span className="block text-[10px] text-[#4E5E78] truncate max-w-[200px]">
                          {d.notes}
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#4E5E78] dark:text-slate-300">
                      {formatBDT(bd.principalDue)}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#92600A] dark:text-[#F0C56E]">
                      {bd.fineDue > 0 ? (
                        <span>
                          {formatBDT(bd.fineDue)}
                          {bd.finePaid > 0 && (
                            <span className="block text-[10px] text-[#0369A1] dark:text-[#38BDF8]">
                              Paid: {formatBDT(bd.finePaid)}
                            </span>
                          )}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#0369A1] dark:text-[#38BDF8]">
                      {formatBDT(bd.totalPaid)}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400">
                      {bd.totalOutstanding > 0 ? formatBDT(bd.totalOutstanding) : '—'}
                    </td>

                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <StatusBadge status={d.status} size="sm" />
                    </td>

                    <td className="py-3 px-4 font-mono text-[#4E5E78] dark:text-slate-400 whitespace-nowrap tabular-nums">
                      {d.paid_at ? formatDate(d.paid_at) : '—'}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {d.isVirtual ? (
                        canEditAdmin ? (
                          <button
                            type="button"
                            onClick={() => setRecordTarget({ month: d.month, year: d.year })}
                            className="px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8] dark:text-[#60A5FA] bg-[#1D4ED8]/10 hover:bg-[#1D4ED8]/15 rounded-lg border border-[#1D4ED8]/25 dark:border-[#60A5FA]/35 cursor-pointer whitespace-nowrap"
                          >
                            + Record
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#4E5E78]">—</span>
                        )
                      ) : (
                        <div className="flex items-center justify-end gap-1">
                          {bd.totalPaid > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  const payload = buildPaymentReceiptPayload(
                                    d,
                                    member,
                                    myMemberRecord?.full_name || profile?.full_name || 'Authorized Club Treasurer'
                                  );
                                  downloadPaymentReceiptImage(payload, crestImage);
                                }}
                                className="p-1.5 text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 dark:hover:bg-[#60A5FA]/15 rounded-lg cursor-pointer"
                                title="Download Receipt Image (PNG)"
                              >
                                <ImageDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setReceiptDue(d)}
                                className="p-1.5 text-[#0369A1] dark:text-[#38BDF8] hover:bg-[#0369A1]/10 dark:hover:bg-[#38BDF8]/15 rounded-lg cursor-pointer"
                                title="Preview / Print Official Receipt"
                              >
                                <Receipt className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}

                          {canEditAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => setEditDue(d)}
                                className="p-1.5 text-[#4E5E78] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] hover:bg-[#EFF3F9] dark:hover:bg-[#18294A] rounded-lg cursor-pointer"
                                title="Edit Payment"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              {isDeleting ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      deleteDueRecord(d.id);
                                      setDeleteConfirmId(null);
                                    }}
                                    className="px-2 py-0.5 bg-rose-600 text-white rounded text-[10px] font-semibold cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteConfirmId(null)}
                                    className="px-1.5 py-0.5 text-[#4E5E78] text-[10px] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirmId(d.id)}
                                  className="p-1.5 text-[#4E5E78] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg cursor-pointer"
                                  title="Delete Entry"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Private Member Documents & Filled Join Form Vault (Admin Only — strict PII protection) */}
      {canEditAdmin && (
        <div className="surface-card rounded-2xl p-5 sm:p-6">
          <MemberDocumentsCard
            memberId={member.id}
            memberName={member.full_name}
            uploadedBy={profile?.id || null}
          />
        </div>
      )}

      {/* Admin-only Record & Edit Payment Modals */}
      {canEditAdmin && (
        <>
          <RecordPaymentModal
            isOpen={Boolean(recordTarget)}
            onClose={() => setRecordTarget(null)}
            initialMemberId={member.id}
            initialMonth={recordTarget?.month}
            initialYear={recordTarget?.year}
          />

          <EditPaymentModal due={editDue} onClose={() => setEditDue(null)} />
        </>
      )}

      {/* Printable / PDF Official Payment Receipt */}
      <PaymentReceiptModal
        due={receiptDue}
        member={member}
        onClose={() => setReceiptDue(null)}
      />
    </PageTransition>
  );
};
