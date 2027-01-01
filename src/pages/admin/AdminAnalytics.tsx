import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { useClubData } from '../../hooks/useClubData';
import { useAdminRealtime } from '../../contexts/AdminRealtimeContext';
import { Member, MonthlyDue } from '../../types';
import {
  computeClubPoolUnitEconomics,
  computeMemberFinancialSummary,
  calculateDueBreakdown,
} from '../../utils/fineCalculator';
import { formatBDT } from '../../utils/formatters';
import {
  AnimatedNumber,
  ChartFrame,
  MemberAvatar,
  SpotCard,
} from '../../components/admin/analytics/AnalyticsPrimitives';
import {
  FundFlowWaterfallChart,
  KpiSparkCard,
  PaymentChannelsDonut,
} from '../../components/admin/analytics/DashboardAnalyticsWidgets';
import { PageTransition } from '../../components/ui/MotionPrimitives';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Coins,
  Crown,
  Medal,
  Search,
  Trophy,
  AlertCircle,
  AlertTriangle,
  Wallet,
} from 'lucide-react';

type StandingsCategory = 'joma' | 'due' | 'jorimana' | 'jorimana_due';

interface StandingRow {
  member: Member;
  principalPaid: number;
  principalDue: number;
  finePaid: number;
  finePending: number;
  totalOutstanding: number;
  paidMonths: number;
  unpaidMonths: number;
}

const CAT_META: Array<{
  id: StandingsCategory;
  label: string;
  bangla: string;
  color: string;
  icon: React.ComponentType<{ className?: string }>;
  emptyText: string;
}> = [
  {
    id: 'joma',
    label: 'Top Paid',
    bangla: 'সর্বোচ্চ জমা',
    color: '#3DD6C6',
    icon: Wallet,
    emptyText: 'No member payments recorded yet',
  },
  {
    id: 'due',
    label: 'Top Due',
    bangla: 'সর্বোচ্চ বকেয়া',
    color: '#F06A6A',
    icon: AlertCircle,
    emptyText: 'Zero outstanding dues across active members',
  },
  {
    id: 'jorimana',
    label: 'Fines Paid',
    bangla: 'সর্বোচ্চ জরিমানা আদায়',
    color: '#D6AC62',
    icon: Coins,
    emptyText: 'No late fines collected yet',
  },
  {
    id: 'jorimana_due',
    label: 'Fines Due',
    bangla: 'সর্বোচ্চ জরিমানা বকেয়া',
    color: '#E5A84B',
    icon: AlertTriangle,
    emptyText: 'No pending late fines due',
  },
];

const getMetric = (row: StandingRow, cat: StandingsCategory): number => {
  if (cat === 'joma') return row.principalPaid;
  if (cat === 'due') return row.totalOutstanding;
  if (cat === 'jorimana') return row.finePaid;
  return row.finePending;
};

const getSub = (row: StandingRow, cat: StandingsCategory): string => {
  if (cat === 'joma') {
    return `${row.paidMonths} mo paid · ${row.member.shares_count || 1} sh`;
  }
  if (cat === 'due') {
    return row.finePending > 0
      ? `${row.unpaidMonths} unpaid · +${formatBDT(row.finePending)} fine`
      : `${row.unpaidMonths} unpaid months`;
  }
  if (cat === 'jorimana') {
    return `${row.member.shares_count || 1} sh · Late fee pool`;
  }
  return `Pending principal ${formatBDT(row.principalDue)}`;
};

export const AdminAnalytics: React.FC = () => {
  const prefersReduced = useReducedMotion();
  const { pulsedKeys } = useAdminRealtime();
  const {
    members,
    monthlyDues,
    selectedMonth,
    selectedYear,
    totalClubPrincipalCollected,
    totalClubFineCollected,
    totalAdmissionFees,
    totalBankInterest,
    totalBankCharges,
    totalClubExpenses,
    activeProjectsCapital,
    realizedProjectNetPL,
    netClubAvailableBalance,
  } = useClubData();

  const [activeCategory, setActiveCategory] = useState<StandingsCategory>('joma');
  const [search, setSearch] = useState('');
  const [tableSort, setTableSort] = useState<'paid' | 'due' | 'fine_paid' | 'fine_due' | 'code'>('paid');
  const [revHidden, setRevHidden] = useState<Record<string, boolean>>({});
  const [hoveredRevKey, setHoveredRevKey] = useState<string | null>(null);

  const standingsRows = useMemo<StandingRow[]>(() => {
    const now = new Date();
    const duesByMember = new Map<string, MonthlyDue[]>();
    monthlyDues.forEach((d) => {
      const list = duesByMember.get(d.member_id) || [];
      list.push(d);
      duesByMember.set(d.member_id, list);
    });

    return members.map((m) => {
      const mDues = duesByMember.get(m.id) || [];
      const summary = computeMemberFinancialSummary(m, mDues, now);
      let extraFinePending = 0;
      mDues.forEach((d) => {
        const bd = calculateDueBreakdown(d, m.shares_count, now);
        extraFinePending += bd.fineOutstanding;
      });
      return {
        member: m,
        principalPaid: summary.totalPaid,
        principalDue: summary.principalOutstanding,
        finePaid: summary.totalFinePaid,
        finePending: Math.max(summary.totalFinePending, extraFinePending),
        totalOutstanding: summary.totalOutstanding,
        paidMonths: summary.totalPaidMonths,
        unpaidMonths: summary.unpaidMonthsCount,
      };
    });
  }, [members, monthlyDues]);

  const rankedByCategory = useMemo(() => {
    const map: Record<StandingsCategory, StandingRow[]> = {
      joma: [...standingsRows].filter((r) => r.principalPaid > 0).sort((a, b) => b.principalPaid - a.principalPaid),
      due: [...standingsRows].filter((r) => r.totalOutstanding > 0).sort((a, b) => b.totalOutstanding - a.totalOutstanding),
      jorimana: [...standingsRows].filter((r) => r.finePaid > 0).sort((a, b) => b.finePaid - a.finePaid),
      jorimana_due: [...standingsRows].filter((r) => r.finePending > 0).sort((a, b) => b.finePending - a.finePending),
    };
    return map;
  }, [standingsRows]);

  const currentRanked = rankedByCategory[activeCategory];
  const activeMeta = CAT_META.find((c) => c.id === activeCategory) || CAT_META[0];
  const podiumTop3 = currentRanked.slice(0, 3);
  const podiumDisplayOrder =
    podiumTop3.length === 3
      ? [
          { row: podiumTop3[1], rank: 2, height: 'h-24', accent: '#5B8DEF' },
          { row: podiumTop3[0], rank: 1, height: 'h-32', accent: '#D6AC62' },
          { row: podiumTop3[2], rank: 3, height: 'h-20', accent: '#3DD6C6' },
        ]
      : podiumTop3.map((row, idx) => ({
          row,
          rank: idx + 1,
          height: idx === 0 ? 'h-32' : idx === 1 ? 'h-24' : 'h-20',
          accent: idx === 0 ? '#D6AC62' : idx === 1 ? '#5B8DEF' : '#3DD6C6',
        }));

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

  // Real sparkline arrays derived strictly from live monthlyDues for selectedYear
  const sparklines = useMemo(() => {
    const principal = Array<number>(12).fill(0);
    const fines = Array<number>(12).fill(0);
    const dues = Array<number>(12).fill(0);
    const totalCum: number[] = [];
    monthlyDues.forEach((d) => {
      if (d.year === selectedYear && d.month >= 1 && d.month <= 12) {
        const idx = d.month - 1;
        principal[idx] += Number(d.amount_paid || 0);
        fines[idx] += Number(d.fine_paid || 0);
        dues[idx] += Math.max(0, Number(d.amount_due || 0) - Number(d.amount_paid || 0));
      }
    });
    let running = 0;
    principal.forEach((val, idx) => {
      running += val + fines[idx];
      totalCum.push(Math.round(running / totalActiveShares));
    });
    return { principal, fines, dues, perShare: totalCum };
  }, [monthlyDues, selectedYear, totalActiveShares]);

  const totalClubOutstanding = useMemo(
    () => standingsRows.reduce((s, r) => s + r.totalOutstanding, 0),
    [standingsRows]
  );

  // Revenue mix donut data (100% real app totals)
  const revenueSlices = useMemo(
    () =>
      [
        { key: 'principal', name: 'Monthly Dues', value: Math.max(0, totalClubPrincipalCollected), color: '#5B8DEF' },
        { key: 'fines', name: 'Late Fines', value: Math.max(0, totalClubFineCollected), color: '#D6AC62' },
        { key: 'fees', name: 'Entry Fees', value: Math.max(0, totalAdmissionFees), color: '#9B8CFF' },
        { key: 'interest', name: 'Bank Interest', value: Math.max(0, totalBankInterest), color: '#3DD6C6' },
        { key: 'project', name: 'Project Profit', value: Math.max(0, realizedProjectNetPL), color: '#3FB984' },
      ].filter((s) => s.value > 0),
    [
      totalClubPrincipalCollected,
      totalClubFineCollected,
      totalAdmissionFees,
      totalBankInterest,
      realizedProjectNetPL,
    ]
  );

  const visibleRevSlices = useMemo(
    () => revenueSlices.filter((s) => !revHidden[s.key]),
    [revenueSlices, revHidden]
  );
  const totalRevenueVisible = useMemo(
    () => visibleRevSlices.reduce((s, d) => s + d.value, 0),
    [visibleRevSlices]
  );

  const fineBarData = useMemo(
    () =>
      standingsRows
        .filter((r) => r.finePaid > 0 || r.finePending > 0)
        .sort((a, b) => b.finePaid + b.finePending - (a.finePaid + a.finePending))
        .slice(0, 12)
        .map((r) => ({
          code: r.member.member_code,
          Paid: r.finePaid,
          Pending: r.finePending,
        })),
    [standingsRows]
  );

  const filteredTableRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = standingsRows.filter((r) => {
      if (!q) return true;
      return (
        r.member.full_name.toLowerCase().includes(q) ||
        r.member.member_code.toLowerCase().includes(q) ||
        (r.member.phone || '').includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (tableSort === 'due') return b.totalOutstanding - a.totalOutstanding;
      if (tableSort === 'fine_paid') return b.finePaid - a.finePaid;
      if (tableSort === 'fine_due') return b.finePending - a.finePending;
      if (tableSort === 'code') return a.member.member_code.localeCompare(b.member.member_code);
      return b.principalPaid - a.principalPaid;
    });
  }, [standingsRows, search, tableSort]);

  const maxRankedVal = Math.max(1, ...currentRanked.map((r) => getMetric(r, activeCategory)));

  return (
    <PageTransition className="space-y-5 sm:space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#2A2F3A]">
        <div>
          <h1 className="text-[22px] sm:text-[24px] font-semibold tracking-tight text-[#EDEFF3] flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-[#D6AC62]" />
            <span>Standings &amp; Charts</span>
          </h1>
          <p className="text-[13px] text-[#9AA4B2] mt-0.5">
            Animated podium, ranked member standings, revenue mix &amp; live pool flow
          </p>
        </div>

        <Link
          to="/admin/reports"
          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-4 rounded-xl bg-[#1F232C] hover:bg-[#262B36] border border-[#2A2F3A] text-[13px] font-medium text-[#5B8DEF] transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <BarChart3 className="w-4 h-4" />
          <span>Export Official PDF Reports</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </header>

      {/* 1. HERO CHART — Animated Podium + Live Category Switcher */}
      <SpotCard
        delay={0.02}
        pulseStamp={Math.max(pulsedKeys.collected, pulsedKeys.outstanding)}
        className="relative overflow-hidden p-4 sm:p-6"
      >
        <div
          aria-hidden="true"
          className="adm-aurora-blob pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[28rem] h-64 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(214,172,98,0.16) 0%, rgba(91,141,239,0.10) 48%, transparent 72%)',
            filter: 'blur(38px)',
          }}
        />

        <div className="relative z-10 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[#EDEFF3] flex items-center gap-2">
                <activeMeta.icon className="w-4 h-4 text-[#D6AC62]" />
                <span>{activeMeta.label} Podium</span>
                <span className="text-[13px] font-normal text-[#9AA4B2]">
                  · {activeMeta.bangla}
                </span>
              </h2>
              <p className="text-[12px] text-[#9AA4B2] mt-0.5">
                Live member standings ranked from verified club ledger records
              </p>
            </div>

            {/* Gliding Category Pills */}
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#121419] border border-[#2A2F3A] self-start lg:self-auto">
              {CAT_META.map((cat) => {
                const isActive = cat.id === activeCategory;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`relative min-h-[38px] sm:min-h-[32px] px-3 rounded-lg text-[12px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                      isActive ? 'text-[#0E1014]' : 'text-[#9AA4B2] hover:text-[#EDEFF3]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="standings-cat-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg"
                        style={{ backgroundColor: cat.color }}
                      />
                    )}
                    <span className="relative z-10">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {podiumTop3.length === 0 ? (
            <div className="py-12 rounded-xl border border-dashed border-[#2A2F3A] bg-[#121419]/50 text-center text-[13px] text-[#9AA4B2]">
              {activeMeta.emptyText}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end pt-4">
              {podiumDisplayOrder.map(({ row, rank, height, accent }, idx) => (
                <motion.div
                  key={`${activeCategory}-${row.member.id}`}
                  initial={prefersReduced ? false : { opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.42, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col items-center text-center"
                >
                  <Link
                    to={`/admin/members/${row.member.id}`}
                    className="group flex flex-col items-center mb-3"
                  >
                    <div className="relative mb-2">
                      {rank === 1 ? (
                        <Crown
                          className="w-5 h-5 text-[#D6AC62] mx-auto mb-1"
                          aria-hidden="true"
                        />
                      ) : (
                        <Medal
                          className="w-4 h-4 mx-auto mb-1"
                          style={{ color: accent }}
                          aria-hidden="true"
                        />
                      )}
                      <div
                        className="p-0.5 rounded-full transition-transform duration-200 group-hover:scale-105"
                        style={{
                          boxShadow: `0 0 0 2px ${accent}`,
                        }}
                      >
                        <MemberAvatar
                          name={row.member.full_name}
                          memberCode={row.member.member_code}
                          src={row.member.profile_image_url}
                          size="md"
                        />
                      </div>
                    </div>

                    <span className="text-[13px] font-semibold text-[#EDEFF3] group-hover:text-[#5B8DEF] truncate max-w-[180px]">
                      {row.member.full_name}
                    </span>
                    <span className="text-[12px] text-[#9AA4B2] font-mono">
                      {row.member.member_code}
                    </span>
                    <span
                      className="text-[16px] font-semibold mt-1 tabular-nums"
                      style={{ color: accent }}
                    >
                      <AnimatedNumber
                        value={getMetric(row, activeCategory)}
                        formatter={(v) => formatBDT(Math.round(v))}
                      />
                    </span>
                  </Link>

                  <motion.div
                    initial={prefersReduced ? false : { scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{ duration: 0.55, delay: 0.1 + idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                    style={{
                      transformOrigin: 'bottom',
                      background: `linear-gradient(180deg, ${accent}2E 0%, ${accent}0C 100%)`,
                      borderColor: `${accent}55`,
                    }}
                    className={`w-full ${height} rounded-t-xl border-x border-t flex flex-col items-center justify-center gap-0.5 px-2`}
                  >
                    <span className="text-[20px] font-semibold tabular-nums" style={{ color: accent }}>
                      #{rank}
                    </span>
                    <span className="text-[12px] text-[#9AA4B2] truncate max-w-full">
                      {getSub(row, activeCategory)}
                    </span>
                  </motion.div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </SpotCard>

      {/* 2. ANIMATED KPI CARDS (100% real sparklines) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiSparkCard
          label="Total Principal Collected"
          value={totalClubPrincipalCollected}
          sublabel={`${totalActiveShares} active shares`}
          sparkData={sparklines.principal}
          sparkColor="#5B8DEF"
          delay={0.04}
          pulseStamp={pulsedKeys.collected}
        />
        <KpiSparkCard
          label="Late Fine Pool"
          value={totalClubFineCollected}
          sublabel={`+${formatBDT(Math.round(unitEconomics.finePoolPerShare))} dividend / share`}
          sparkData={sparklines.fines}
          sparkColor="#D6AC62"
          delay={0.07}
          pulseStamp={pulsedKeys.collected}
        />
        <KpiSparkCard
          label="Total Outstanding Dues"
          value={totalClubOutstanding}
          sublabel={`${rankedByCategory.due.length} members with balance`}
          changeLabel={totalClubOutstanding === 0 ? 'Settled' : `${rankedByCategory.due.length} due`}
          sparkData={sparklines.dues}
          sparkColor="#F06A6A"
          positiveIsGood={false}
          delay={0.1}
          pulseStamp={pulsedKeys.outstanding}
        />
        <KpiSparkCard
          label="Net Value / Share"
          value={Math.round(unitEconomics.netEquityPerShare)}
          sublabel={`Net worth ${formatBDT(Math.round(unitEconomics.totalPoolNetWorth))}`}
          sparkData={sparklines.perShare}
          sparkColor="#3DD6C6"
          delay={0.13}
          pulseStamp={Math.max(pulsedKeys.collected, pulsedKeys.projects, pulsedKeys.bank)}
        />
      </section>

      {/* 3. INTERACTIVE CHARTS: Ranked Bars + Revenue Donut + Channels + Fine Exposure + Waterfall */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <ChartFrame
          title={`Ranked Standings · ${activeMeta.label}`}
          subtitle={`${currentRanked.length} members ranked by ${activeMeta.label.toLowerCase()}`}
          empty={currentRanked.length === 0}
          emptyText={activeMeta.emptyText}
          delay={0.14}
          pulseStamp={Math.max(pulsedKeys.collected, pulsedKeys.outstanding)}
          className="lg:col-span-7"
        >
          {(isFs) => (
            <div className={`space-y-2.5 overflow-y-auto pr-1 ${isFs ? 'max-h-[500px]' : 'max-h-[340px]'}`}>
              {currentRanked.slice(0, isFs ? 50 : 10).map((row, idx) => {
                const val = getMetric(row, activeCategory);
                const pct = Math.max(4, Math.round((val / maxRankedVal) * 100));
                return (
                  <Link
                    key={row.member.id}
                    to={`/admin/members/${row.member.id}`}
                    className="group block rounded-xl p-2 hover:bg-[#1F232C]/70 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 text-[12px] font-semibold text-[#9AA4B2] tabular-nums shrink-0">
                          #{idx + 1}
                        </span>
                        <MemberAvatar
                          name={row.member.full_name}
                          memberCode={row.member.member_code}
                          src={row.member.profile_image_url}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <span className="text-[13px] font-medium text-[#EDEFF3] group-hover:text-[#5B8DEF] truncate block">
                            {row.member.full_name}
                          </span>
                          <span className="text-[12px] text-[#9AA4B2] truncate block">
                            {row.member.member_code} · {getSub(row, activeCategory)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 tabular-nums">
                        <span className="text-[13px] font-semibold" style={{ color: activeMeta.color }}>
                          {formatBDT(val)}
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#9AA4B2] opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#121419] overflow-hidden">
                      <motion.div
                        initial={prefersReduced ? false : { width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.6, delay: idx * 0.03, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full rounded-full"
                        style={{ backgroundColor: activeMeta.color }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </ChartFrame>

        {/* Revenue Mix Donut */}
        <ChartFrame
          title="Revenue Mix"
          subtitle="Gross club inflows across dues, fines, fees, interest & profit"
          legend={revenueSlices.map((s) => ({ key: s.key, label: s.name, color: s.color }))}
          hiddenSeries={revHidden}
          onToggleSeries={(k) => setRevHidden((prev) => ({ ...prev, [k]: !prev[k] }))}
          empty={revenueSlices.length === 0}
          delay={0.18}
          pulseStamp={Math.max(pulsedKeys.collected, pulsedKeys.bank, pulsedKeys.projects)}
          className="lg:col-span-5"
        >
          {(isFs) => (
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-4">
              <div className={`sm:col-span-5 relative w-full ${isFs ? 'h-[300px]' : 'h-[210px]'}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={visibleRevSlices}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={isFs ? 76 : 52}
                      outerRadius={isFs ? 110 : 76}
                      paddingAngle={3}
                      stroke="none"
                      onMouseLeave={() => setHoveredRevKey(null)}
                    >
                      {visibleRevSlices.map((s) => {
                        const lifted = hoveredRevKey === s.key;
                        return (
                          <Cell
                            key={s.key}
                            fill={s.color}
                            onMouseEnter={() => setHoveredRevKey(s.key)}
                            style={{
                              cursor: 'pointer',
                              transform: lifted ? 'scale(1.05)' : 'scale(1)',
                              transformOrigin: '50% 50%',
                              transition:
                                'transform 180ms cubic-bezier(0.16, 1, 0.3, 1), opacity 160ms ease',
                              opacity: hoveredRevKey && !lifted ? 0.45 : 1,
                            }}
                          />
                        );
                      })}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0]?.payload as (typeof revenueSlices)[number];
                        const pct =
                          totalRevenueVisible > 0
                            ? ((item.value / totalRevenueVisible) * 100).toFixed(1)
                            : '0';
                        return (
                          <div className="rounded-xl border border-[#2A2F3A] bg-[#121419] px-3 py-2 text-[12px] text-[#EDEFF3] tabular-nums">
                            <span className="font-semibold block">{item.name}</span>
                            <span style={{ color: item.color }} className="font-semibold">
                              {formatBDT(item.value)} ({pct}%)
                            </span>
                          </div>
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
                  <span className="text-[14px] font-semibold text-[#EDEFF3] tabular-nums">
                    {formatBDT(totalRevenueVisible)}
                  </span>
                  <span className="text-[12px] text-[#9AA4B2]">Inflows</span>
                </div>
              </div>

              <div className="sm:col-span-7 divide-y divide-[#2A2F3A] text-[13px]">
                {visibleRevSlices.map((s) => {
                  const pct =
                    totalRevenueVisible > 0
                      ? ((s.value / totalRevenueVisible) * 100).toFixed(1)
                      : '0.0';
                  return (
                    <div
                      key={s.key}
                      onMouseEnter={() => setHoveredRevKey(s.key)}
                      onMouseLeave={() => setHoveredRevKey(null)}
                      className="py-2.5 flex items-center justify-between gap-2"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                          style={{ backgroundColor: s.color }}
                        />
                        <span className="truncate font-medium text-[#EDEFF3]">{s.name}</span>
                      </span>
                      <span className="tabular-nums font-medium text-[#EDEFF3] shrink-0">
                        {formatBDT(s.value)}{' '}
                        <span className="text-[12px] text-[#9AA4B2]">({pct}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </ChartFrame>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <PaymentChannelsDonut
          monthlyDues={monthlyDues}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
          pulseStamp={pulsedKeys.collected}
        />

        <ChartFrame
          title="Fine Paid vs Pending by Member"
          subtitle="Top members with late fine activity"
          legend={[
            { key: 'Paid', label: 'Fine Paid', color: '#D6AC62' },
            { key: 'Pending', label: 'Fine Pending', color: '#F06A6A' },
          ]}
          empty={fineBarData.length === 0}
          delay={0.2}
          pulseStamp={Math.max(pulsedKeys.collected, pulsedKeys.outstanding)}
          className="lg:col-span-7"
        >
          {(isFs) => (
            <div className={`w-full ${isFs ? 'h-[400px]' : 'h-[230px]'}`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fineBarData} margin={{ top: 8, right: 8, left: -8, bottom: 4 }}>
                  <CartesianGrid stroke="rgba(154,164,178,0.14)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="code" stroke="#9AA4B2" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#9AA4B2" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(154,164,178,0.06)' }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <div className="rounded-xl border border-[#2A2F3A] bg-[#121419] px-3 py-2 text-[12px] text-[#EDEFF3] tabular-nums space-y-1">
                          <span className="font-semibold block">{label}</span>
                          {payload.map((p) => (
                            <div key={String(p.name)} className="flex justify-between gap-4">
                              <span className="text-[#9AA4B2]">{p.name}</span>
                              <span className="font-semibold" style={{ color: String(p.color) }}>
                                {formatBDT(Number(p.value || 0))}
                              </span>
                            </div>
                          ))}
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="Paid" fill="#D6AC62" radius={[4, 4, 0, 0]} maxBarSize={24} />
                  <Bar dataKey="Pending" fill="#F06A6A" radius={[4, 4, 0, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartFrame>
      </section>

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

      {/* 4. DETAILED MEMBER STANDINGS TABLE */}
      <SpotCard delay={0.22} className="overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-[#2A2F3A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-semibold text-[#EDEFF3]">
              Complete Member Standings ({filteredTableRows.length})
            </h3>
            <p className="text-[12px] text-[#9AA4B2]">
              Verified principal paid, dues outstanding &amp; fine exposure per member
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-52">
              <Search className="w-3.5 h-3.5 text-[#9AA4B2] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search member..."
                aria-label="Search member standings"
                className="w-full min-h-[44px] sm:min-h-[34px] pl-8 pr-2.5 rounded-lg bg-[#121419] border border-[#2A2F3A] text-[12px] text-[#EDEFF3] placeholder:text-[#9AA4B2] focus:outline-none focus:border-[#5B8DEF]"
              />
            </div>

            <select
              value={tableSort}
              onChange={(e) => setTableSort(e.target.value as typeof tableSort)}
              aria-label="Sort standings table"
              className="min-h-[44px] sm:min-h-[34px] px-2.5 rounded-lg bg-[#121419] border border-[#2A2F3A] text-[12px] font-medium text-[#EDEFF3] focus:outline-none cursor-pointer"
            >
              <option value="paid">Sort: Top Paid</option>
              <option value="due">Sort: Top Due</option>
              <option value="fine_paid">Sort: Fines Paid</option>
              <option value="fine_due">Sort: Fines Due</option>
              <option value="code">Sort: Member Code</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] min-w-[700px]">
            <thead className="sticky top-0 bg-[#121419] text-[#9AA4B2] text-[12px] border-b border-[#2A2F3A]">
              <tr>
                <th className="py-3 px-4 font-medium">Rank</th>
                <th className="py-3 px-4 font-medium">Member</th>
                <th className="py-3 px-4 font-medium text-center">Shares</th>
                <th className="py-3 px-4 font-medium text-right">Principal Paid</th>
                <th className="py-3 px-4 font-medium text-right">Fine Paid</th>
                <th className="py-3 px-4 font-medium text-right">Fine Due</th>
                <th className="py-3 px-4 font-medium text-right">Total Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A2F3A]">
              {filteredTableRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#9AA4B2]">
                    No members match your search.
                  </td>
                </tr>
              ) : (
                filteredTableRows.map((row, idx) => (
                  <tr key={row.member.id} className="hover:bg-[#1F232C]/60 transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#9AA4B2] tabular-nums">
                      #{idx + 1}
                    </td>
                    <td className="py-3 px-4">
                      <Link
                        to={`/admin/members/${row.member.id}`}
                        className="inline-flex items-center gap-2.5 group min-w-0"
                      >
                        <MemberAvatar
                          name={row.member.full_name}
                          memberCode={row.member.member_code}
                          src={row.member.profile_image_url}
                          size="xs"
                        />
                        <div className="min-w-0">
                          <span className="font-medium text-[#EDEFF3] group-hover:text-[#5B8DEF] block truncate">
                            {row.member.full_name}
                          </span>
                          <span className="text-[12px] text-[#9AA4B2] font-mono">
                            {row.member.member_code}
                          </span>
                        </div>
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-center tabular-nums text-[#EDEFF3]">
                      {row.member.shares_count || 1}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-[#3DD6C6] tabular-nums">
                      {formatBDT(row.principalPaid)}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-[#D6AC62] tabular-nums">
                      {row.finePaid > 0 ? formatBDT(row.finePaid) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-[#E5A84B] tabular-nums">
                      {row.finePending > 0 ? formatBDT(row.finePending) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums">
                      {row.totalOutstanding > 0 ? (
                        <span className="text-[#F06A6A]">{formatBDT(row.totalOutstanding)}</span>
                      ) : (
                        <span className="text-[#3FB984]">Settled</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </SpotCard>
    </PageTransition>
  );
};
