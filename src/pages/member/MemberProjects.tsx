import React, { useMemo, useState } from 'react';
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
import { PageTransition } from '../../components/ui/MotionPrimitives';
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
        NetPL: m.isSettled ? m.netProfitLoss : 0,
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DFE6F0] dark:border-[#233452]">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0F1B33] dark:text-white flex items-center gap-2.5">
            <Briefcase className="w-6 h-6 text-[#1D4ED8] dark:text-[#60A5FA]" />
            <span>ক্লাব প্রজেক্ট, খরচ ও লাভ-ক্ষতি পোর্টাল</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#4E5E78] dark:text-[#9BB0CD] mt-0.5">
            ক্লাবের প্রতিটি যৌথ বিনিয়োগের ক্রয়মূল্য, অতিরিক্ত খরচ, বিক্রয় আয় ও নিট লাভ-ক্ষতির স্বচ্ছ হিসাব
          </p>
        </div>
      </div>

      {/* 4 Key Project & P&L Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 font-mono tabular-nums">
        <div className="surface-card rounded-2xl p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-sans font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
              মোট বিনিয়োগ (Invested)
            </span>
            <Briefcase className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
          </div>
          <div className="text-lg sm:text-2xl font-extrabold text-[#0F1B33] dark:text-white">
            {formatBDT(totalProjectInvested)}
          </div>
          <span className="text-[11px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
            {clubProjects.length}টি মোট প্রজেক্ট
          </span>
        </div>

        <div className="surface-card rounded-2xl p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-sans font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
              চলমান মূলধন (Active)
            </span>
            <Wallet className="w-4 h-4 text-[#92600A] dark:text-[#F0C56E]" />
          </div>
          <div className="text-lg sm:text-2xl font-extrabold text-[#92600A] dark:text-[#F0C56E]">
            {formatBDT(activeProjectsCapital)}
          </div>
          <span className="text-[11px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
            চলমান প্রজেক্টে বিনিয়োগকৃত
          </span>
        </div>

        <div className="surface-card rounded-2xl p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-sans font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
              মোট বিক্রয় / আয় (Return)
            </span>
            <Coins className="w-4 h-4 text-[#0369A1] dark:text-[#38BDF8]" />
          </div>
          <div className="text-lg sm:text-2xl font-extrabold text-[#0369A1] dark:text-[#38BDF8]">
            {formatBDT(totalProjectRevenue)}
          </div>
          <span className="text-[11px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
            বিক্রয় ও ফেরত তহবিল
          </span>
        </div>

        <div className="surface-card rounded-2xl p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-sans font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
              নিট লাভ / ক্ষতি (Net P&amp;L)
            </span>
            {realizedProjectNetPL >= 0 ? (
              <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <TrendingDown className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            )}
          </div>
          <div
            className={`text-lg sm:text-2xl font-extrabold ${
              realizedProjectNetPL >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {realizedProjectNetPL >= 0
              ? `+${formatBDT(realizedProjectNetPL)}`
              : `-${formatBDT(Math.abs(realizedProjectNetPL))}`}
          </div>
          <span className="text-[11px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
            অর্জিত নিট লাভ/ক্ষতি
          </span>
        </div>
      </div>

      {/* Live Club Available Fund Reconciliation Strip */}
      <div className="surface-card rounded-2xl px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="font-bold text-[#0F1B33] dark:text-white flex items-center gap-1.5 shrink-0">
          <Scale className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
          <span>ক্লাবের অবশিষ্ট তহবিল হিসাব (Available Fund Reconciliation)</span>
        </span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono tabular-nums text-[11px] sm:text-xs">
          <span>
            সদস্য জমা <strong className="text-[#0369A1] dark:text-[#38BDF8]">{formatBDT(totalClubCollected)}</strong>
          </span>
          {totalAdmissionFees > 0 && (
            <>
              <span className="text-[#4E5E78]">+</span>
              <span>
                ভর্তি ফি <strong className="text-[#92600A] dark:text-[#F0C56E]">{formatBDT(totalAdmissionFees)}</strong>
              </span>
            </>
          )}
          {totalBankInterest > 0 && (
            <>
              <span className="text-[#4E5E78]">+</span>
              <span>
                মুনাফা <strong className="text-[#92600A] dark:text-[#F0C56E]">{formatBDT(totalBankInterest)}</strong>
              </span>
            </>
          )}
          <span className="text-[#4E5E78]">−</span>
          <span>
            খরচ ও চার্জ{' '}
            <strong className="text-rose-600 dark:text-rose-400">
              {formatBDT(totalClubExpenses + totalBankCharges)}
            </strong>
          </span>
          <span className="text-[#4E5E78]">−</span>
          <span>
            প্রজেক্ট ব্যয় <strong className="text-[#92600A] dark:text-[#F0C56E]">{formatBDT(totalProjectInvested)}</strong>
          </span>
          <span className="text-[#4E5E78]">+</span>
          <span>
            বিক্রয় আয় <strong className="text-emerald-600 dark:text-emerald-400">{formatBDT(totalProjectRevenue)}</strong>
          </span>
          <span className="text-[#4E5E78]">=</span>
          <span className="font-extrabold text-[#1D4ED8] dark:text-[#38BDF8]">
            অবশিষ্ট {formatBDT(netClubAvailableBalance)}
          </span>
        </div>
      </div>

      {/* Member Join-Date Cohort Participation Rule + Digital Investment Chart */}
      {filteredProjects.length > 0 && (
        <div className="surface-card rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#0F1B33] dark:text-white">
                Project Cost vs Sale Return Comparison
              </h2>
              <p className="text-[11px] text-[#4E5E78] dark:text-[#9BB0CD]">
                Digital performance overview across club ventures
              </p>
            </div>
            {myMemberRecord && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#0369A1] dark:text-[#38BDF8]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Your Share Cutoff: {formatDate(memberJoinDate)}</span>
              </span>
            )}
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projectChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <RechartsTooltip
                  formatter={(val) => formatBDT(Number(val || 0))}
                  contentStyle={{
                    backgroundColor: '#0B1220',
                    border: '1px solid #233452',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#fff',
                  }}
                />
                <Bar dataKey="Cost" fill="#D6AC62" radius={[6, 6, 0, 0]} maxBarSize={26} />
                <Bar dataKey="Return" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="surface-card p-3.5 rounded-2xl flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="w-4 h-4 text-[#4E5E78] absolute left-3.5 top-2.5" />
          <input
            type="text"
            placeholder="প্রজেক্টের নাম বা বিবরণ খুঁজুন..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-3 py-2 text-xs bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl overflow-x-auto max-w-full">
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
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                statusFilter === tab.id
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#4E5E78] dark:text-slate-300 hover:text-[#0F1B33] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Project Cards & Profit/Loss Ledger */}
      {filteredProjects.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center space-y-2">
          <Briefcase className="w-8 h-8 text-[#1D4ED8] dark:text-[#60A5FA] mx-auto" />
          <p className="text-sm font-bold text-[#0F1B33] dark:text-white">
            এখনো কোনো প্রজেক্ট পাওয়া যায়নি
          </p>
          <p className="text-xs text-[#4E5E78] dark:text-[#9BB0CD]">
            অ্যাডমিন প্যানেল থেকে নতুন প্রজেক্ট যুক্ত করা হলে এখানে তার খরচ ও লাভ-ক্ষতি দেখা যাবে।
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProjects.map((project) => {
              const m = getProjectNetProfitLoss(project);
              const catMeta = PROJECT_CATEGORY_META[project.category] || PROJECT_CATEGORY_META.other;
              const stMeta = PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.active;
              const rawImg = project.image_url?.trim() || '';
              const renderImg = rawImg.startsWith('data:image/')
                ? rawImg
                : resolveRenderableProofImageUrl(rawImg);

              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => setSelectedProject(project)}
                  className="surface-card surface-card-hover rounded-2xl overflow-hidden text-left flex flex-col justify-between cursor-pointer group"
                >
                  <div>
                    <div className="aspect-[16/10] bg-[#EFF3F9] dark:bg-[#17243C] overflow-hidden flex items-center justify-center">
                      {renderImg && !failedImages[project.id] ? (
                        <img
                          src={renderImg}
                          alt={project.name}
                          referrerPolicy="no-referrer"
                          onError={() => setFailedImages((prev) => ({ ...prev, [project.id]: true }))}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1.5 text-[#4E5E78] dark:text-[#9BB0CD]">
                          <Briefcase className="w-8 h-8 text-[#1D4ED8] dark:text-[#60A5FA]" />
                          <span className="text-[11px] font-medium">{catMeta.bnLabel}</span>
                        </div>
                      )}
                    </div>

                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span className="text-[#4E5E78] dark:text-[#9BB0CD] truncate">
                          {catMeta.bnLabel} · {formatDate(project.purchase_date)}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md border font-bold shrink-0 ${stMeta.toneClass}`}>
                          {stMeta.bnLabel}
                        </span>
                      </div>

                      <h3 className="text-sm sm:text-base font-extrabold text-[#0F1B33] dark:text-white group-hover:text-[#1D4ED8] dark:group-hover:text-[#60A5FA] transition-colors truncate">
                        {project.name}
                      </h3>

                      <p className="text-xs text-[#4E5E78] dark:text-slate-300 line-clamp-2 min-h-[32px]">
                        {project.description || 'বিস্তারিত বিবরণ ও খরচের হিসাব দেখতে ক্লিক করুন।'}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 py-3 border-t border-[#DFE6F0] dark:border-[#233452] bg-[#EFF3F9]/55 dark:bg-[#0D172B]/55 flex items-center justify-between gap-3 font-mono tabular-nums">
                    <div>
                      <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                        মোট খরচ
                      </span>
                      <span className="text-xs sm:text-sm font-extrabold text-[#0F1B33] dark:text-white">
                        {formatBDT(m.totalCost)}
                      </span>
                    </div>

                    <div className="text-right">
                      {m.isSettled ? (
                        <>
                          <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                            লাভ / ক্ষতি
                          </span>
                          <span
                            className={`text-xs sm:text-sm font-extrabold ${
                              m.netProfitLoss >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {m.netProfitLoss >= 0
                              ? `+${formatBDT(m.netProfitLoss)}`
                              : `-${formatBDT(Math.abs(m.netProfitLoss))}`}
                          </span>
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-sans font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
                          <Eye className="w-3.5 h-3.5" />
                          <span>বিস্তারিত</span>
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Profit & Loss Statement Table */}
          <div className="surface-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#DFE6F0] dark:border-[#233452] flex flex-wrap items-center justify-between gap-2 bg-[#EFF3F9]/70 dark:bg-[#0F1B33]/40">
              <div>
                <h2 className="text-sm font-bold text-[#0F1B33] dark:text-white">
                  প্রজেক্টভিত্তিক খরচ ও লাভ-ক্ষতি তালিকা (Profit &amp; Loss Sheet)
                </h2>
                <p className="text-[11px] text-[#4E5E78] dark:text-[#9BB0CD]">
                  যেকোনো সারিতে ক্লিক করে সম্পূর্ণ বিবরণ ও অতিরিক্ত খরচের তালিকা দেখুন
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#EFF3F9] dark:bg-[#17243C] text-[#4E5E78] dark:text-slate-400 border-b border-[#DFE6F0] dark:border-[#233452]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">তারিখ</th>
                    <th className="py-3 px-4 font-semibold">প্রজেক্ট</th>
                    <th className="py-3 px-4 font-semibold text-right">ক্রয়মূল্য</th>
                    <th className="py-3 px-4 font-semibold text-right">অতিরিক্ত খরচ</th>
                    <th className="py-3 px-4 font-semibold text-right">মোট ব্যয়</th>
                    <th className="py-3 px-4 font-semibold text-right">বিক্রয় আয়</th>
                    <th className="py-3 px-4 font-semibold text-right">লাভ / ক্ষতি</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFE6F0] dark:divide-[#233452]">
                  {filteredProjects.map((p) => {
                    const m = getProjectNetProfitLoss(p);
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setSelectedProject(p)}
                        className="hover:bg-[#EFF3F9]/60 dark:hover:bg-[#17243C]/60 transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4 font-mono text-[#0F1B2E] dark:text-slate-200 whitespace-nowrap tabular-nums">
                          {formatDate(p.purchase_date)}
                        </td>
                        <td className="py-3 px-4 min-w-[180px]">
                          <span className="font-bold text-[#0F1B33] dark:text-white block">
                            {p.name}
                          </span>
                          <span className="text-[10px] text-[#4E5E78] dark:text-[#9BB0CD]">
                            {PROJECT_CATEGORY_META[p.category]?.bnLabel}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F1B2E] dark:text-slate-200 whitespace-nowrap">
                          {formatBDT(p.purchase_price)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400 whitespace-nowrap">
                          {formatBDT(m.extraExpenses)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-[#0F1B33] dark:text-white whitespace-nowrap">
                          {formatBDT(m.totalCost)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-[#0369A1] dark:text-[#38BDF8] whitespace-nowrap">
                          {m.saleAmount > 0 ? formatBDT(m.saleAmount) : 'চলমান'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-extrabold tabular-nums whitespace-nowrap">
                          {m.isSettled ? (
                            <span
                              className={
                                m.netProfitLoss >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }
                            >
                              {m.netProfitLoss >= 0
                                ? `+${formatBDT(m.netProfitLoss)}`
                                : `-${formatBDT(Math.abs(m.netProfitLoss))}`}
                            </span>
                          ) : (
                            <span className="text-[#92600A] dark:text-[#F0C56E] text-[11px] font-sans">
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
          </div>
        </>
      )}

      <ProjectDetailModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
      />
    </PageTransition>
  );
};
