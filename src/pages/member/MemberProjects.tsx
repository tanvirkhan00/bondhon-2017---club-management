import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
} from 'recharts';
import { useClubData } from '../../hooks/useClubData';
import { ClubProject, ProjectStatus } from '../../types';
import { formatBDT, formatDate } from '../../utils/formatters';
import { resolveRenderableProofImageUrl } from '../../utils/proofImageUtils';
import {
  getProjectNetProfitLoss,
  PROJECT_CATEGORY_META,
  PROJECT_STATUS_META,
} from '../../utils/projectAccounting';
import { ClubFundOverviewBand } from '../../components/ClubFundOverviewBand';
import { ProjectDetailModal } from '../../components/ProjectDetailModal';
import { PageTransition, AnimatedNumber } from '../../components/ui/MotionPrimitives';
import { SpotCard, ChartFrame } from '../../components/admin/analytics/AnalyticsPrimitives';
import {
  Briefcase,
  TrendingUp,
  TrendingDown,
  Wallet,
  Coins,
  Eye,
  Search,
  Scale,
  ShieldCheck,
} from 'lucide-react';

export const MemberProjects: React.FC = () => {
  const {
    myMemberRecord,
    clubProjects,
    publicClubHighlights,
    totalClubCollected,
    totalAdmissionFees,
    totalBankInterest,
    totalBankCharges,
    totalClubExpenses,
    totalProjectInvested,
    activeProjectsCapital,
    totalProjectRevenue,
    realizedProjectNetPL,
    netClubAvailableBalance,
  } = useClubData();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [selectedProject, setSelectedProject] = useState<ClubProject | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [hiddenSeries, setHiddenSeries] = useState<Record<string, boolean>>({});

  const filteredProjects = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return clubProjects.filter((p) => {
      const matchStatus = statusFilter === 'all' || p.status === statusFilter;
      if (!matchStatus) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        PROJECT_CATEGORY_META[p.category]?.bnLabel.toLowerCase().includes(q)
      );
    });
  }, [clubProjects, searchQuery, statusFilter]);

  const memberJoinDate = (myMemberRecord?.join_date || '2024-04-01').slice(0, 10);

  const projectChartData = useMemo(() => {
    return filteredProjects.slice(0, 10).map((p) => {
      const m = getProjectNetProfitLoss(p);
      return {
        name: p.name.length > 14 ? `${p.name.slice(0, 14)}…` : p.name,
        Cost: m.totalCost,
        Return: m.saleAmount,
      };
    });
  }, [filteredProjects]);

  return (
    <PageTransition className="space-y-6">
      {/* Top Watch + Collected vs Available Club Fund + #1 Top Contributor */}
      <ClubFundOverviewBand
        highlights={publicClubHighlights}
        currentMemberId={myMemberRecord?.id}
      />

      {/* Portal Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#2A2F3A]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#EDEFF3] flex items-center gap-2.5">
            <Briefcase className="w-6 h-6 text-[#5B8DEF]" />
            <span>ক্লাব প্রজেক্ট, খরচ ও লাভ-ক্ষতি পোর্টাল</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#9AA4B2] mt-0.5">
            ক্লাবের প্রতিটি যৌথ বিনিয়োগের ক্রয়মূল্য, অতিরিক্ত খরচ, বিক্রয় আয় ও নিট লাভ-ক্ষতির স্বচ্ছ হিসাব
          </p>
        </div>
      </div>

      {/* 4 Key Project & P&L Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 font-mono tabular-nums">
        <SpotCard className="rounded-2xl p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-sans font-medium text-[#9AA4B2]">
              মোট বিনিয়োগ (Invested)
            </span>
            <Briefcase className="w-4 h-4 text-[#5B8DEF]" />
          </div>
          <div className="text-2xl font-bold text-[#EDEFF3]">
            <AnimatedNumber value={Math.round(totalProjectInvested)} formatter={formatBDT} />
          </div>
          <span className="text-xs font-sans text-[#9AA4B2] block">
            {clubProjects.length}টি মোট প্রজেক্ট
          </span>
        </SpotCard>

        <SpotCard className="rounded-2xl p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-sans font-medium text-[#9AA4B2]">
              চলমান মূলধন (Active)
            </span>
            <Wallet className="w-4 h-4 text-[#D6AC62]" />
          </div>
          <div className="text-2xl font-bold text-[#D6AC62]">
            <AnimatedNumber value={Math.round(activeProjectsCapital)} formatter={formatBDT} />
          </div>
          <span className="text-xs font-sans text-[#9AA4B2] block">
            চলমান প্রজেক্টে বিনিয়োগকৃত
          </span>
        </SpotCard>

        <SpotCard className="rounded-2xl p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-sans font-medium text-[#9AA4B2]">
              মোট বিক্রয় / আয় (Return)
            </span>
            <Coins className="w-4 h-4 text-[#3DD6C6]" />
          </div>
          <div className="text-2xl font-bold text-[#3DD6C6]">
            <AnimatedNumber value={Math.round(totalProjectRevenue)} formatter={formatBDT} />
          </div>
          <span className="text-xs font-sans text-[#9AA4B2] block">
            বিক্রয় ও ফেরত তহবিল
          </span>
        </SpotCard>

        <SpotCard className="rounded-2xl p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-sans font-medium text-[#9AA4B2]">
              নিট লাভ / ক্ষতি (Net P&amp;L)
            </span>
            {realizedProjectNetPL >= 0 ? (
              <TrendingUp className="w-4 h-4 text-[#3FB984]" />
            ) : (
              <TrendingDown className="w-4 h-4 text-[#F06A6A]" />
            )}
          </div>
          <div
            className={`text-2xl font-bold ${
              realizedProjectNetPL >= 0 ? 'text-[#3FB984]' : 'text-[#F06A6A]'
            }`}
          >
            {realizedProjectNetPL >= 0 ? '+' : '-'}
            <AnimatedNumber value={Math.round(Math.abs(realizedProjectNetPL))} formatter={formatBDT} />
          </div>
          <span className="text-xs font-sans text-[#9AA4B2] block">
            অর্জিত নিট লাভ/ক্ষতি
          </span>
        </SpotCard>
      </div>

      {/* Live Club Available Fund Reconciliation Strip */}
      <SpotCard className="rounded-2xl px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="font-semibold text-[#EDEFF3] flex items-center gap-1.5 shrink-0">
          <Scale className="w-4 h-4 text-[#5B8DEF]" />
          <span>ক্লাবের অবশিষ্ট তহবিল হিসাব (Available Fund Reconciliation)</span>
        </span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono tabular-nums text-xs">
          <span className="text-[#9AA4B2]">
            সদস্য জমা <strong className="text-[#3DD6C6]">{formatBDT(totalClubCollected)}</strong>
          </span>
          {totalAdmissionFees > 0 && (
            <>
              <span className="text-[#9AA4B2]">+</span>
              <span className="text-[#9AA4B2]">
                ভর্তি ফি <strong className="text-[#D6AC62]">{formatBDT(totalAdmissionFees)}</strong>
              </span>
            </>
          )}
          {totalBankInterest > 0 && (
            <>
              <span className="text-[#9AA4B2]">+</span>
              <span className="text-[#9AA4B2]">
                মুনাফা <strong className="text-[#D6AC62]">{formatBDT(totalBankInterest)}</strong>
              </span>
            </>
          )}
          <span className="text-[#9AA4B2]">−</span>
          <span className="text-[#9AA4B2]">
            খরচ ও চার্জ{' '}
            <strong className="text-[#F06A6A]">
              {formatBDT(totalClubExpenses + totalBankCharges)}
            </strong>
          </span>
          <span className="text-[#9AA4B2]">−</span>
          <span className="text-[#9AA4B2]">
            প্রজেক্ট ব্যয় <strong className="text-[#D6AC62]">{formatBDT(totalProjectInvested)}</strong>
          </span>
          <span className="text-[#9AA4B2]">+</span>
          <span className="text-[#9AA4B2]">
            বিক্রয় আয় <strong className="text-[#3FB984]">{formatBDT(totalProjectRevenue)}</strong>
          </span>
          <span className="text-[#9AA4B2]">=</span>
          <span className="font-bold text-[#5B8DEF]">
            অবশিষ্ট {formatBDT(netClubAvailableBalance)}
          </span>
        </div>
      </SpotCard>

      {/* Interactive Investment Comparison Chart */}
      {filteredProjects.length > 0 && (
        <ChartFrame
          title="Project Cost vs Sale Return Comparison"
          subtitle="Performance overview across club ventures"
          headerRight={
            myMemberRecord ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#3DD6C6]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Your Share Cutoff: {formatDate(memberJoinDate)}</span>
              </span>
            ) : undefined
          }
          legend={[
            { key: 'Cost', label: 'Total Cost', color: '#D6AC62' },
            { key: 'Return', label: 'Sale Return', color: '#3FB984' },
          ]}
          hiddenSeries={hiddenSeries}
          onToggleSeries={(key) => setHiddenSeries((prev) => ({ ...prev, [key]: !prev[key] }))}
          empty={projectChartData.length === 0}
        >
          {(isFullscreen) => (
            <div style={{ height: isFullscreen ? 420 : 240 }} className="w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={projectChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2A2F3A" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#9AA4B2' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#9AA4B2' }} axisLine={false} tickLine={false} />
                  <RechartsTooltip
                    formatter={(val) => formatBDT(Number(val || 0))}
                    contentStyle={{
                      backgroundColor: '#121419',
                      border: '1px solid #2A2F3A',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#EDEFF3',
                    }}
                  />
                  {!hiddenSeries.Cost && (
                    <Bar dataKey="Cost" fill="#D6AC62" radius={[6, 6, 0, 0]} maxBarSize={26} />
                  )}
                  {!hiddenSeries.Return && (
                    <Bar dataKey="Return" fill="#3FB984" radius={[6, 6, 0, 0]} maxBarSize={26} />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartFrame>
      )}

      {/* Filter & Search Toolbar */}
      <SpotCard className="p-3.5 rounded-2xl flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="w-4 h-4 text-[#9AA4B2] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="প্রজেক্টের নাম বা বিবরণ খুঁজুন..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full min-h-[44px] pl-10 pr-3 py-2 text-xs sm:text-sm bg-[#0E1014] border border-[#2A2F3A] rounded-xl text-[#EDEFF3] placeholder:text-[#9AA4B2]/70 focus:outline-hidden focus:border-[#5B8DEF]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0E1014] border border-[#2A2F3A] rounded-xl overflow-x-auto max-w-full">
          {(
            [
              { id: 'all', label: 'সকল' },
              { id: 'active', label: 'চলমান' },
              { id: 'sold', label: 'বিক্রিত' },
              { id: 'completed', label: 'সম্পন্ন' },
              { id: 'loss', label: 'ক্ষতি' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[44px] px-3.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                statusFilter === tab.id
                  ? 'bg-[#5B8DEF] text-white'
                  : 'text-[#9AA4B2] hover:text-[#EDEFF3]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </SpotCard>

      {/* Project Cards & Profit/Loss Ledger */}
      {filteredProjects.length === 0 ? (
        <SpotCard className="rounded-2xl p-12 text-center space-y-2 border-dashed">
          <Briefcase className="w-8 h-8 text-[#5B8DEF] mx-auto" />
          <p className="text-sm font-bold text-[#EDEFF3]">
            এখনো কোনো প্রজেক্ট পাওয়া যায়নি
          </p>
          <p className="text-xs text-[#9AA4B2]">
            অ্যাডমিন প্যানেল থেকে নতুন প্রজেক্ট যুক্ত করা হলে এখানে তার খরচ ও লাভ-ক্ষতি দেখা যাবে।
          </p>
        </SpotCard>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProjects.map((project, idx) => {
              const m = getProjectNetProfitLoss(project);
              const catMeta = PROJECT_CATEGORY_META[project.category] || PROJECT_CATEGORY_META.other;
              const stMeta = PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.active;
              const rawImg = project.image_url?.trim() || '';
              const renderImg = rawImg.startsWith('data:image/')
                ? rawImg
                : resolveRenderableProofImageUrl(rawImg);
              const progressPct = m.isSettled
                ? m.totalCost > 0
                  ? Math.min(100, Math.round((m.saleAmount / m.totalCost) * 100))
                  : 100
                : m.totalCost > 0
                  ? Math.min(100, Math.round((Math.max(0, m.totalCost - m.extraExpenses) / m.totalCost) * 100))
                  : 0;

              return (
                <motion.button
                  key={project.id}
                  type="button"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, delay: Math.min(idx * 0.04, 0.24) }}
                  onClick={() => setSelectedProject(project)}
                  className="adm-spot-card rounded-2xl overflow-hidden text-left flex flex-col justify-between cursor-pointer group"
                >
                  <div>
                    <div className="aspect-[16/10] bg-[#121419] overflow-hidden flex items-center justify-center">
                      {renderImg && !failedImages[project.id] ? (
                        <img
                          src={renderImg}
                          alt={project.name}
                          referrerPolicy="no-referrer"
                          onError={() => setFailedImages((prev) => ({ ...prev, [project.id]: true }))}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1.5 text-[#9AA4B2]">
                          <Briefcase className="w-8 h-8 text-[#5B8DEF]" />
                          <span className="text-xs font-medium">{catMeta.bnLabel}</span>
                        </div>
                      )}
                    </div>

                    <div className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs font-mono">
                        <span className="text-[#9AA4B2] truncate">
                          {catMeta.bnLabel} · {formatDate(project.purchase_date)}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md border font-semibold shrink-0 ${stMeta.toneClass}`}>
                          {stMeta.bnLabel}
                        </span>
                      </div>

                      <h3 className="text-sm sm:text-base font-bold text-[#EDEFF3] group-hover:text-[#5B8DEF] transition-colors truncate">
                        {project.name}
                      </h3>

                      <p className="text-xs text-[#9AA4B2] line-clamp-2 min-h-[34px]">
                        {project.description || 'বিস্তারিত বিবরণ ও খরচের হিসাব দেখতে ক্লিক করুন।'}
                      </p>

                      {/* Progress Visual */}
                      <div className="space-y-1 pt-1">
                        <div className="flex items-center justify-between text-xs font-mono text-[#9AA4B2]">
                          <span>{m.isSettled ? 'Recovery' : 'Base Capital Share'}</span>
                          <span className="text-[#EDEFF3]">{progressPct}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#0E1014] overflow-hidden border border-[#2A2F3A]">
                          <motion.div
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: progressPct / 100 }}
                            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                            style={{ originX: 0 }}
                            className={`h-full rounded-full ${
                              m.isSettled
                                ? m.netProfitLoss >= 0
                                  ? 'bg-[#3FB984]'
                                  : 'bg-[#F06A6A]'
                                : 'bg-[#5B8DEF]'
                            }`}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 py-3 border-t border-[#2A2F3A] bg-[#121419]/80 flex items-center justify-between gap-3 font-mono tabular-nums">
                    <div>
                      <span className="text-xs font-sans text-[#9AA4B2] block">
                        মোট খরচ
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-[#EDEFF3]">
                        {formatBDT(m.totalCost)}
                      </span>
                    </div>

                    <div className="text-right">
                      {m.isSettled ? (
                        <>
                          <span className="text-xs font-sans text-[#9AA4B2] block">
                            লাভ / ক্ষতি
                          </span>
                          <span
                            className={`text-xs sm:text-sm font-bold ${
                              m.netProfitLoss >= 0 ? 'text-[#3FB984]' : 'text-[#F06A6A]'
                            }`}
                          >
                            {m.netProfitLoss >= 0
                              ? `+${formatBDT(m.netProfitLoss)}`
                              : `-${formatBDT(Math.abs(m.netProfitLoss))}`}
                          </span>
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-sans font-semibold text-[#5B8DEF]">
                          <Eye className="w-3.5 h-3.5" />
                          <span>বিস্তারিত</span>
                        </span>
                      )}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Profit & Loss Statement Table */}
          <SpotCard className="rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#2A2F3A] flex flex-wrap items-center justify-between gap-2 bg-[#121419]">
              <div>
                <h2 className="text-sm font-bold text-[#EDEFF3]">
                  প্রজেক্টভিত্তিক খরচ ও লাভ-ক্ষতি তালিকা (Profit &amp; Loss Sheet)
                </h2>
                <p className="text-xs text-[#9AA4B2]">
                  যেকোনো সারিতে ক্লিক করে সম্পূর্ণ বিবরণ ও অতিরিক্ত খরচের তালিকা দেখুন
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#121419] text-[#9AA4B2] border-b border-[#2A2F3A]">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">তারিখ</th>
                    <th className="py-3.5 px-4 font-semibold">প্রজেক্ট</th>
                    <th className="py-3.5 px-4 font-semibold text-right">ক্রয়মূল্য</th>
                    <th className="py-3.5 px-4 font-semibold text-right">অতিরিক্ত খরচ</th>
                    <th className="py-3.5 px-4 font-semibold text-right">মোট ব্যয়</th>
                    <th className="py-3.5 px-4 font-semibold text-right">বিক্রয় আয়</th>
                    <th className="py-3.5 px-4 font-semibold text-right">লাভ / ক্ষতি</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A2F3A]">
                  {filteredProjects.map((p) => {
                    const m = getProjectNetProfitLoss(p);
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setSelectedProject(p)}
                        className="hover:bg-[#1F232C] transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4 font-mono text-[#EDEFF3] whitespace-nowrap tabular-nums">
                          {formatDate(p.purchase_date)}
                        </td>
                        <td className="py-3 px-4 min-w-[180px]">
                          <span className="font-semibold text-[#EDEFF3] block">
                            {p.name}
                          </span>
                          <span className="text-xs text-[#9AA4B2]">
                            {PROJECT_CATEGORY_META[p.category]?.bnLabel}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#EDEFF3] whitespace-nowrap">
                          {formatBDT(p.purchase_price)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F06A6A] whitespace-nowrap">
                          {formatBDT(m.extraExpenses)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-[#EDEFF3] whitespace-nowrap">
                          {formatBDT(m.totalCost)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-[#3DD6C6] whitespace-nowrap">
                          {m.saleAmount > 0 ? formatBDT(m.saleAmount) : 'চলমান'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                          {m.isSettled ? (
                            <span
                              className={m.netProfitLoss >= 0 ? 'text-[#3FB984]' : 'text-[#F06A6A]'}
                            >
                              {m.netProfitLoss >= 0
                                ? `+${formatBDT(m.netProfitLoss)}`
                                : `-${formatBDT(Math.abs(m.netProfitLoss))}`}
                            </span>
                          ) : (
                            <span className="text-[#D6AC62] text-xs font-sans">
                              চলমান বিনিয়োগ
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </SpotCard>
        </>
      )}

      <ProjectDetailModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
      />
    </PageTransition>
  );
};
