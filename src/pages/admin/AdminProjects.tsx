import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { useClubData } from '../../hooks/useClubData';
import { useAuth } from '../../hooks/useAuth';
import { ClubProject, ProjectStatus } from '../../types';
import { formatBDT, formatDate } from '../../utils/formatters';
import { resolveRenderableProofImageUrl } from '../../utils/proofImageUtils';
import {
  getProjectNetProfitLoss,
  PROJECT_CATEGORY_META,
  PROJECT_STATUS_META,
} from '../../utils/projectAccounting';
import { downloadClubTablePdf } from '../../utils/reportPdfGenerator';
import { KpiSparkCard } from '../../components/admin/analytics/DashboardAnalyticsWidgets';
import { SpotCard } from '../../components/admin/analytics/AnalyticsPrimitives';
import { useAdminRealtime } from '../../contexts/AdminRealtimeContext';
import { ProjectsAnalyticsCharts } from '../../components/AdminPageCharts';
import { ProjectFormModal } from '../../components/ProjectFormModal';
import { ProjectDetailModal } from '../../components/ProjectDetailModal';
import { PageTransition } from '../../components/ui/MotionPrimitives';
import {
  Briefcase,
  PlusCircle,
  Search,
  Download,
  Edit2,
  Trash2,
  Eye,
  Receipt,
  CheckCircle2,
  Scale,
} from 'lucide-react';

export const AdminProjects: React.FC = () => {
  const { canEditAdmin } = useAuth();
  const { pulsedKeys } = useAdminRealtime();
  const {
    clubProjects,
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
    deleteClubProject,
  } = useClubData();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ClubProject | null>(null);
  const [formFocus, setFormFocus] = useState<'settlement' | 'expense' | null>(null);
  const [detailProject, setDetailProject] = useState<ClubProject | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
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
        (p.quantity_label || '').toLowerCase().includes(q) ||
        PROJECT_CATEGORY_META[p.category]?.label.toLowerCase().includes(q)
      );
    });
  }, [clubProjects, searchQuery, statusFilter]);

  const countsByStatus = useMemo(() => {
    return clubProjects.reduce(
      (acc, p) => {
        acc[p.status] = (acc[p.status] || 0) + 1;
        return acc;
      },
      { active: 0, sold: 0, completed: 0, loss: 0 } as Record<ProjectStatus, number>
    );
  }, [clubProjects]);

  // Real project sparklines derived strictly from chronological clubProjects
  const projectSparklines = useMemo(() => {
    const sorted = [...clubProjects].sort((a, b) =>
      (a.purchase_date || '').localeCompare(b.purchase_date || '')
    );
    const invested = sorted.map((p) => getProjectNetProfitLoss(p).totalCost);
    const activeCap = sorted.map((p) =>
      p.status === 'active' ? getProjectNetProfitLoss(p).totalCost : 0
    );
    const returns = sorted.map((p) => getProjectNetProfitLoss(p).saleAmount);
    const netPl = sorted.map((p) => {
      const m = getProjectNetProfitLoss(p);
      return m.isSettled ? m.netProfitLoss : 0;
    });
    return { invested, activeCap, returns, netPl };
  }, [clubProjects]);

  const handleOpenCreate = () => {
    setEditingProject(null);
    setFormFocus(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (project: ClubProject, focus: 'settlement' | 'expense' | null = null) => {
    setEditingProject(project);
    setFormFocus(focus);
    setFormOpen(true);
  };

  const handleExportPdf = () => {
    const todayIso = new Date().toISOString().substring(0, 10);
    downloadClubTablePdf({
      filename: `Bondhon_2017_Projects_PL_Report_${todayIso}.pdf`,
      title: 'Bondhon 2017 Club Projects & Profit/Loss Ledger',
      subtitle: `Complete asset investments, project expenses, sale returns & net P&L (${filteredProjects.length} projects)`,
      orientation: 'landscape',
      kpis: [
        { label: 'Total Invested', value: `BDT ${Math.round(totalProjectInvested).toLocaleString('en-US')}` },
        { label: 'Active Capital', value: `BDT ${Math.round(activeProjectsCapital).toLocaleString('en-US')}` },
        { label: 'Total Sales/Return', value: `BDT ${Math.round(totalProjectRevenue).toLocaleString('en-US')}` },
        {
          label: 'Realized Net P&L',
          value: `${realizedProjectNetPL >= 0 ? '+' : '-'}BDT ${Math.abs(Math.round(realizedProjectNetPL)).toLocaleString('en-US')}`,
        },
      ],
      columns: [
        { header: 'Purchase Date', weight: 1.0, align: 'left', mono: true },
        { header: 'Project / Asset Name', weight: 2.0, align: 'left' },
        { header: 'Category', weight: 1.1, align: 'left' },
        { header: 'Purchase', weight: 1.0, align: 'right', mono: true },
        { header: 'Extra Exp', weight: 1.0, align: 'right', mono: true },
        { header: 'Total Cost', weight: 1.1, align: 'right', mono: true },
        { header: 'Sale / Return', weight: 1.1, align: 'right', mono: true },
        { header: 'Net Profit / Loss', weight: 1.2, align: 'right', mono: true },
        { header: 'Status', weight: 0.9, align: 'center' },
      ],
      rows: filteredProjects.map((p) => {
        const m = getProjectNetProfitLoss(p);
        return [
          formatDate(p.purchase_date),
          p.name,
          PROJECT_CATEGORY_META[p.category]?.label || p.category,
          `BDT ${Math.round(p.purchase_price).toLocaleString('en-US')}`,
          `BDT ${Math.round(m.extraExpenses).toLocaleString('en-US')}`,
          `BDT ${Math.round(m.totalCost).toLocaleString('en-US')}`,
          m.saleAmount > 0 ? `BDT ${Math.round(m.saleAmount).toLocaleString('en-US')}` : 'Ongoing',
          m.isSettled
            ? `${m.netProfitLoss >= 0 ? '+' : '-'}BDT ${Math.abs(Math.round(m.netProfitLoss)).toLocaleString('en-US')}`
            : 'Unrealized',
          p.status.toUpperCase(),
        ];
      }),
    });
  };

  return (
    <PageTransition className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#DFE6F0] dark:border-[#233452]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F1B2E] dark:text-slate-100 flex items-center gap-2.5">
            <Briefcase className="w-6 h-6 text-[#1D4ED8] dark:text-[#60A5FA]" />
            <span>Club Projects &amp; Profit / Loss Portal</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#4E5E78] dark:text-slate-400 mt-0.5">
            Manage joint asset purchases (cattle, agriculture, trade), track project costs, realize profit/loss &amp; publish to Our Projects
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F1B2E] dark:text-slate-200 bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] hover:bg-[#EFF3F9] dark:hover:bg-[#17243C] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export P&amp;L PDF</span>
          </button>

          {canEditAdmin && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Add Project / Purchase</span>
            </button>
          )}
        </div>
      </div>

      {/* Hero Charts: Invested vs Return Bars, Sector Donut & Net P&L Chart */}
      <ProjectsAnalyticsCharts projects={clubProjects} pulseStamp={pulsedKeys.projects} />

      {/* Top 4 P&L Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiSparkCard
          label="Total Project Invested"
          value={totalProjectInvested}
          sublabel={`${clubProjects.length} total · purchase & extra costs`}
          changeLabel={`${clubProjects.length} assets`}
          sparkData={projectSparklines.invested}
          sparkColor="#5B8DEF"
          delay={0.02}
          pulseStamp={pulsedKeys.projects}
        />
        <KpiSparkCard
          label="Active Capital Deployed"
          value={activeProjectsCapital}
          sublabel={`${countsByStatus.active} running project${countsByStatus.active === 1 ? '' : 's'}`}
          changeLabel={`${countsByStatus.active} live`}
          sparkData={projectSparklines.activeCap}
          sparkColor="#E5A84B"
          delay={0.05}
          pulseStamp={pulsedKeys.projects}
        />
        <KpiSparkCard
          label="Total Sale Returns"
          value={totalProjectRevenue}
          sublabel={`${countsByStatus.sold + countsByStatus.completed + countsByStatus.loss} settled project${
            countsByStatus.sold + countsByStatus.completed + countsByStatus.loss === 1 ? '' : 's'
          }`}
          sparkData={projectSparklines.returns}
          sparkColor="#3DD6C6"
          delay={0.08}
          pulseStamp={pulsedKeys.projects}
        />
        <KpiSparkCard
          label="Realized Net P&L"
          value={realizedProjectNetPL}
          formatter={(v) =>
            v >= 0 ? `+${formatBDT(Math.round(v))}` : `-${formatBDT(Math.abs(Math.round(v)))}`
          }
          sublabel={`Club Available Fund: ${formatBDT(netClubAvailableBalance)}`}
          changeLabel={realizedProjectNetPL >= 0 ? 'Net Profit' : 'Net Loss'}
          sparkData={projectSparklines.netPl.map((v) => Math.max(0, v))}
          sparkColor={realizedProjectNetPL >= 0 ? '#3FB984' : '#F06A6A'}
          positiveIsGood={realizedProjectNetPL >= 0}
          delay={0.11}
          pulseStamp={pulsedKeys.projects}
        />
      </div>

      {/* Live Fund Reconciliation Formula Bar */}
      <SpotCard
        delay={0.12}
        pulseStamp={Math.max(pulsedKeys.projects, pulsedKeys.collected, pulsedKeys.expenses)}
        className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs"
      >
        <span className="font-bold text-[#0F1B2E] dark:text-[#EDEFF3] uppercase tracking-wider text-[11px] flex items-center gap-1.5 shrink-0">
          <Scale className="w-3.5 h-3.5 text-[#3DD6C6]" />
          <span>Club Available Fund Math</span>
        </span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono tabular-nums">
          <span>
            Collected <strong className="text-[#3DD6C6]">{formatBDT(totalClubCollected)}</strong>
          </span>
          {totalAdmissionFees > 0 && (
            <>
              <span className="text-[#4E5E78]">+</span>
              <span>
                Entry Fees <strong className="text-[#D6AC62]">{formatBDT(totalAdmissionFees)}</strong>
              </span>
            </>
          )}
          {totalBankInterest > 0 && (
            <>
              <span className="text-[#4E5E78]">+</span>
              <span>
                Interest <strong className="text-[#D6AC62]">{formatBDT(totalBankInterest)}</strong>
              </span>
            </>
          )}
          <span className="text-[#4E5E78]">−</span>
          <span>
            Expenses &amp; Fees{' '}
            <strong className="text-[#F06A6A]">
              {formatBDT(totalClubExpenses + totalBankCharges)}
            </strong>
          </span>
          <span className="text-[#4E5E78]">−</span>
          <span>
            Invested <strong className="text-[#E5A84B]">{formatBDT(totalProjectInvested)}</strong>
          </span>
          <span className="text-[#4E5E78]">+</span>
          <span>
            Returns <strong className="text-[#3FB984]">{formatBDT(totalProjectRevenue)}</strong>
          </span>
          <span className="text-[#4E5E78]">=</span>
          <span className="font-extrabold text-[#3DD6C6] border-l border-[#2A2F3A] pl-3">
            Available {formatBDT(netClubAvailableBalance)}
          </span>
        </div>
      </SpotCard>

      {/* Search & Status Filter Bar */}
      <div className="surface-card p-3.5 rounded-2xl flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="w-4 h-4 text-[#4E5E78] absolute left-3.5 top-2.5" />
          <input
            type="text"
            placeholder="Search projects by name, category, quantity or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-3 py-2 text-xs sm:text-sm bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8] text-[#0F1B2E] dark:text-slate-100"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl max-w-full overflow-x-auto">
          {(
            [
              { id: 'all', label: `All (${clubProjects.length})` },
              { id: 'active', label: `Active (${countsByStatus.active})` },
              { id: 'sold', label: `Sold (${countsByStatus.sold})` },
              { id: 'completed', label: `Completed (${countsByStatus.completed})` },
              { id: 'loss', label: `Loss (${countsByStatus.loss})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                statusFilter === tab.id
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#4E5E78] dark:text-slate-300 hover:text-[#0F1B2E] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State OR Project Cards + Profit & Loss Ledger Table */}
      {filteredProjects.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center">
            <Briefcase className="w-7 h-7" />
          </div>
          <h2 className="text-base font-bold text-[#0F1B2E] dark:text-white">
            {clubProjects.length === 0
              ? 'No Club Investment Projects Added Yet'
              : 'No projects match this filter'}
          </h2>
          <p className="text-xs text-[#4E5E78] dark:text-[#9BB0CD] max-w-md mx-auto leading-relaxed">
            {clubProjects.length === 0
              ? 'When the club purchases an asset (such as cattle/goru, crops, or land), add it here with photos, purchase cost, and extra expenses. It will automatically publish to "Our Projects" on the landing page.'
              : 'Try clearing the search term or switching the status tab.'}
          </p>
          {canEditAdmin && clubProjects.length === 0 && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold rounded-xl cursor-pointer transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Add First Project</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Project Visual Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredProjects.map((proj) => {
              const m = getProjectNetProfitLoss(proj);
              const catMeta = PROJECT_CATEGORY_META[proj.category] || PROJECT_CATEGORY_META.other;
              const stMeta = PROJECT_STATUS_META[proj.status] || PROJECT_STATUS_META.active;
              const rawImg = proj.image_url?.trim() || '';
              const renderImg = rawImg.startsWith('data:image/')
                ? rawImg
                : resolveRenderableProofImageUrl(rawImg);
              const isDeleting = confirmDeleteId === proj.id;

              const isSettled = m.isSettled;
              const progressPct = isSettled
                ? m.totalCost > 0
                  ? Math.min(100, Math.round((m.saleAmount / m.totalCost) * 100))
                  : 0
                : m.totalCost > 0
                ? Math.min(100, Math.round((proj.purchase_price / m.totalCost) * 100))
                : 0;
              const progressColor = isSettled
                ? m.netProfitLoss >= 0
                  ? '#3FB984'
                  : '#F06A6A'
                : '#5B8DEF';

              return (
                <SpotCard
                  key={proj.id}
                  pulseStamp={pulsedKeys.projects}
                  className="flex flex-col justify-between"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => setDetailProject(proj)}
                      className="w-full text-left block cursor-pointer group"
                    >
                      <div className="relative aspect-[16/9] bg-[#17243C] overflow-hidden flex items-center justify-center">
                        {renderImg && !failedImages[proj.id] ? (
                          <img
                            src={renderImg}
                            alt={proj.name}
                            referrerPolicy="no-referrer"
                            onError={() => setFailedImages((prev) => ({ ...prev, [proj.id]: true }))}
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                          />
                        ) : (
                          <div className="flex flex-col items-center gap-1.5 text-[#9BB0CD]">
                            <Briefcase className="w-7 h-7 text-[#60A5FA]" />
                            <span className="text-[11px] font-medium">{catMeta.bnLabel}</span>
                          </div>
                        )}
                      </div>

                      <div className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                          <span className="text-[#9BB0CD] truncate">
                            {catMeta.label} · {formatDate(proj.purchase_date)}
                          </span>
                          <span className={`px-2 py-0.5 rounded-md border font-bold shrink-0 ${stMeta.toneClass}`}>
                            {stMeta.label.split(' ')[0]}
                          </span>
                        </div>

                        <h3 className="text-sm font-extrabold text-[#F3F6FC] group-hover:text-[#38BDF8] transition-colors truncate">
                          {proj.name}
                        </h3>

                        <p className="text-xs text-[#9BB0CD] line-clamp-2 min-h-[32px]">
                          {proj.description || 'No description added.'}
                        </p>
                      </div>
                    </button>

                    <div className="px-4 pb-3 grid grid-cols-3 gap-2 text-xs font-mono tabular-nums border-t border-[#233452] pt-3">
                      <div>
                        <span className="text-[10px] font-sans text-[#9BB0CD] block">Total Cost</span>
                        <span className="font-bold text-white">{formatBDT(m.totalCost)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-sans text-[#9BB0CD] block">Sale / Return</span>
                        <span className="font-bold text-[#38BDF8]">
                          {m.saleAmount > 0 ? formatBDT(m.saleAmount) : 'Running'}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] font-sans text-[#9BB0CD] block">
                          {m.isSettled ? 'Net P&L' : 'Extra Cost'}
                        </span>
                        {m.isSettled ? (
                          <span
                            className={`font-extrabold ${
                              m.netProfitLoss >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {m.netProfitLoss >= 0
                              ? `+${formatBDT(m.netProfitLoss)}`
                              : `-${formatBDT(Math.abs(m.netProfitLoss))}`}
                          </span>
                        ) : (
                          <span className="font-bold text-rose-400">{formatBDT(m.extraExpenses)}</span>
                        )}
                      </div>
                    </div>

                    {/* Real Project Progress / Capital Recovery Bar */}
                    <div className="px-4 pb-3 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] tabular-nums">
                        <span className="text-[#9AA4B2]">
                          {isSettled ? 'Capital Recovery' : 'Base Purchase Share'}
                        </span>
                        <span className="font-semibold" style={{ color: progressColor }}>
                          {isSettled
                            ? m.totalCost > 0
                              ? `${Math.round((m.saleAmount / m.totalCost) * 100)}%`
                              : '0%'
                            : `${progressPct}% base`}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#121419] border border-[#2A2F3A]/80 overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${progressPct}%` }}
                          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                          className="h-full rounded-full"
                          style={{ backgroundColor: progressColor }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="px-4 py-2.5 bg-[#0D172B] border-t border-[#233452] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setDetailProject(proj)}
                      className="inline-flex items-center gap-1 font-semibold text-[#60A5FA] hover:underline cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Details</span>
                    </button>

                    {canEditAdmin && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(proj, 'expense')}
                          className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-[#17243C] hover:bg-[#1E2F4D] text-[#F0C56E] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          title="Add project expense"
                        >
                          <Receipt className="w-3 h-3" />
                          <span>+Cost</span>
                        </button>

                        {proj.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(proj, 'settlement')}
                            className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 font-semibold inline-flex items-center gap-1 cursor-pointer"
                            title="Record sale and realize profit/loss"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Sell</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleOpenEdit(proj, null)}
                          className="min-w-[34px] min-h-[34px] p-1.5 inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-[#17243C] cursor-pointer"
                          title="Edit Project"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        {isDeleting ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                deleteClubProject(proj.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-0.5 rounded bg-rose-600 text-white font-bold text-[10px] cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-1.5 py-0.5 text-slate-400 text-[10px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(proj.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 cursor-pointer"
                            title="Delete Project"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </SpotCard>
              );
            })}
          </div>

          {/* Dedicated Project Profit & Loss Statement Table */}
          <div className="surface-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#233452] flex flex-wrap items-center justify-between gap-3 bg-[#0F1B33]/50">
              <div>
                <h2 className="text-sm font-bold text-[#F3F6FC]">
                  Project-Wise Expense, Revenue &amp; Profit/Loss Statement
                </h2>
                <p className="text-[11px] text-[#9BB0CD]">
                  Complete cost &amp; return ledger reconciling directly with Club Available Balance
                </p>
              </div>
              <span
                className={`text-sm font-mono font-extrabold tabular-nums ${
                  realizedProjectNetPL >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                Realized P&amp;L:{' '}
                {realizedProjectNetPL >= 0
                  ? `+${formatBDT(realizedProjectNetPL)}`
                  : `-${formatBDT(Math.abs(realizedProjectNetPL))}`}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#17243C] text-[#9BB0CD] border-b border-[#233452]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Date</th>
                    <th className="py-3 px-4 font-semibold">Project / Asset</th>
                    <th className="py-3 px-4 font-semibold text-right">Purchase Price</th>
                    <th className="py-3 px-4 font-semibold text-right">Extra Expenses</th>
                    <th className="py-3 px-4 font-semibold text-right">Total Cost</th>
                    <th className="py-3 px-4 font-semibold text-right">Sale / Return</th>
                    <th className="py-3 px-4 font-semibold text-right">Profit / Loss</th>
                    <th className="py-3 px-4 font-semibold text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#233452]">
                  {filteredProjects.map((p) => {
                    const m = getProjectNetProfitLoss(p);
                    const stMeta = PROJECT_STATUS_META[p.status] || PROJECT_STATUS_META.active;
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setDetailProject(p)}
                        className="hover:bg-[#17243C]/60 transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap tabular-nums">
                          {formatDate(p.purchase_date)}
                        </td>
                        <td className="py-3 px-4 min-w-[200px]">
                          <span className="font-semibold text-white block">{p.name}</span>
                          <span className="text-[10px] text-[#9BB0CD]">
                            {PROJECT_CATEGORY_META[p.category]?.label}
                            {p.quantity_label ? ` · ${p.quantity_label}` : ''} · Funded via{' '}
                            {p.funding_source === 'bank' ? 'Sonali Bank' : 'Cash'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                          {formatBDT(p.purchase_price)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-rose-400 whitespace-nowrap">
                          {formatBDT(m.extraExpenses)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-white whitespace-nowrap">
                          {formatBDT(m.totalCost)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-[#38BDF8] whitespace-nowrap">
                          {m.saleAmount > 0 ? formatBDT(m.saleAmount) : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-extrabold tabular-nums whitespace-nowrap">
                          {m.isSettled ? (
                            <span className={m.netProfitLoss >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                              {m.netProfitLoss >= 0
                                ? `+${formatBDT(m.netProfitLoss)}`
                                : `-${formatBDT(Math.abs(m.netProfitLoss))}`}
                            </span>
                          ) : (
                            <span className="text-[#F0C56E] text-[11px] font-sans font-semibold">
                              Ongoing Capital
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <span className={`inline-flex px-2 py-0.5 rounded-md border text-[10px] font-bold ${stMeta.toneClass}`}>
                            {stMeta.label.split(' ')[0]}
                          </span>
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

      {canEditAdmin && (
        <ProjectFormModal
          isOpen={formOpen}
          onClose={() => setFormOpen(false)}
          editingProject={editingProject}
          initialFocusSection={formFocus}
        />
      )}

      <ProjectDetailModal
        project={detailProject}
        onClose={() => setDetailProject(null)}
      />
    </PageTransition>
  );
};
