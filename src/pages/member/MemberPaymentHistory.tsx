import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useClubData } from '../../hooks/useClubData';
import { FISCAL_YEARS, formatBDT, formatDate, getMonthName, MONTH_NAMES } from '../../utils/formatters';
import { calculateDueBreakdown } from '../../utils/fineCalculator';
import { StatusBadge } from '../../components/StatusBadge';
import { DashboardClock } from '../../components/DashboardClock';
import { PaymentReceiptModal } from '../../components/PaymentReceiptModal';
import { PageTransition, AnimatedNumber } from '../../components/ui/MotionPrimitives';
import { SpotCard, ChartFrame } from '../../components/admin/analytics/AnalyticsPrimitives';
import {
  buildPaymentReceiptPayload,
  downloadPaymentReceiptImage,
  resolvePaymentMethod,
} from '../../utils/receiptGenerator';
import crestImage from '../../assets/images/bondhon_club_crest_1793703027252.jpg';
import { MonthlyDue } from '../../types';
import { ProofImageModal, ProofImagePreviewTarget } from '../../components/ProofImageModal';
import {
  History,
  Search,
  Wallet,
  CheckCircle2,
  Coins,
  AlertCircle,
  Receipt,
  ImageDown,
  Image as ImageIcon,
} from 'lucide-react';

const CHANNEL_COLORS = ['#5B8DEF', '#3DD6C6', '#D6AC62', '#3FB984', '#9B8CFF'];

export const MemberPaymentHistory: React.FC = () => {
  const { myDues, myMemberRecord } = useClubData();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedYearFilter, setSelectedYearFilter] = useState<string>('all');
  const [selectedMonthFilter, setSelectedMonthFilter] = useState<string>('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [receiptDue, setReceiptDue] = useState<MonthlyDue | null>(null);
  const [proofPreview, setProofPreview] = useState<ProofImagePreviewTarget | null>(null);
  const [hiddenTrend, setHiddenTrend] = useState<Record<string, boolean>>({});
  const [hiddenChannels, setHiddenChannels] = useState<Record<string, boolean>>({});

  const years = useMemo(() => {
    const set = new Set<number>(FISCAL_YEARS);
    myDues.forEach((d) => {
      const yr = Number(d.year);
      if (yr && !isNaN(yr) && yr > 2000) {
        set.add(yr);
      }
    });
    set.add(new Date().getFullYear());
    return Array.from(set).sort((a, b) => b - a);
  }, [myDues]);

  const filteredRecords = useMemo(() => {
    return myDues
      .filter((d) => {
        const monthName = getMonthName(d.month).toLowerCase();
        const yearStr = String(d.year);
        const methodStr = resolvePaymentMethod(d).toLowerCase();
        const notesStr = (d.notes || '').toLowerCase();
        const q = searchQuery.toLowerCase().trim();
        const matchSearch =
          !q ||
          monthName.includes(q) ||
          yearStr.includes(searchQuery.trim()) ||
          methodStr.includes(q) ||
          notesStr.includes(q);

        const matchYear = selectedYearFilter === 'all' || d.year === Number(selectedYearFilter);
        const matchMonth = selectedMonthFilter === 'all' || d.month === Number(selectedMonthFilter);
        const matchStatus = selectedStatusFilter === 'all' || d.status === selectedStatusFilter;

        return matchSearch && matchYear && matchMonth && matchStatus;
      })
      .sort((a, b) => {
        const keyA = a.year * 100 + a.month;
        const keyB = b.year * 100 + b.month;
        return sortOrder === 'desc' ? keyB - keyA : keyA - keyB;
      });
  }, [myDues, searchQuery, selectedYearFilter, selectedMonthFilter, selectedStatusFilter, sortOrder]);

  const filteredBreakdown = filteredRecords.reduce(
    (acc, d) => {
      const bd = calculateDueBreakdown(d, myMemberRecord?.shares_count);
      return {
        due: acc.due + bd.totalDue,
        paid: acc.paid + bd.principalPaid,
        finePaid: acc.finePaid + bd.finePaid,
        outstanding: acc.outstanding + bd.totalOutstanding,
      };
    },
    { due: 0, paid: 0, finePaid: 0, outstanding: 0 }
  );

  const settledPct =
    filteredBreakdown.due > 0
      ? Math.round(((filteredBreakdown.paid + filteredBreakdown.finePaid) / filteredBreakdown.due) * 100)
      : 0;

  const chartTimelineData = useMemo(() => {
    return [...filteredRecords]
      .sort((a, b) => a.year * 100 + a.month - (b.year * 100 + b.month))
      .slice(-12)
      .map((d) => {
        const bd = calculateDueBreakdown(d, myMemberRecord?.shares_count);
        return {
          period: `${getMonthName(d.month).slice(0, 3)} ${String(d.year).slice(-2)}`,
          Paid: bd.totalPaid,
          Due: bd.totalOutstanding,
        };
      });
  }, [filteredRecords, myMemberRecord?.shares_count]);

  const channelDonutData = useMemo(() => {
    const counts = new Map<string, number>();
    filteredRecords.forEach((d) => {
      const bd = calculateDueBreakdown(d, myMemberRecord?.shares_count);
      if (bd.totalPaid > 0) {
        const m = resolvePaymentMethod(d);
        counts.set(m, (counts.get(m) || 0) + bd.totalPaid);
      }
    });
    return Array.from(counts.entries()).map(([name, value], i) => ({
      name,
      value,
      color: CHANNEL_COLORS[i % CHANNEL_COLORS.length],
    }));
  }, [filteredRecords, myMemberRecord?.shares_count]);

  const visibleChannels = useMemo(
    () => channelDonutData.filter((c) => !hiddenChannels[c.name]),
    [channelDonutData, hiddenChannels]
  );

  return (
    <PageTransition className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#2A2F3A]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#EDEFF3] flex items-center gap-2.5">
            <History className="w-6 h-6 text-[#5B8DEF]" />
            <span>Payment Ledger</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#9AA4B2] mt-0.5 font-mono">
            {myMemberRecord?.full_name} · {myMemberRecord?.member_code}
          </p>
        </div>
        <DashboardClock />
      </div>

      {/* Summary KPI Strip with Count-Up */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <SpotCard className="rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#9AA4B2]">Total Billed</span>
            <div className="w-8 h-8 rounded-lg bg-[#5B8DEF]/12 border border-[#5B8DEF]/25 text-[#5B8DEF] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[#EDEFF3]">
              <AnimatedNumber value={Math.round(filteredBreakdown.due)} formatter={formatBDT} />
            </div>
            <span className="text-xs text-[#9AA4B2]">{filteredRecords.length} cycles</span>
          </div>
        </SpotCard>

        <SpotCard className="rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#9AA4B2]">Principal Paid</span>
            <div className="w-8 h-8 rounded-lg bg-[#3FB984]/12 border border-[#3FB984]/25 text-[#3FB984] flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[#3FB984]">
              <AnimatedNumber value={Math.round(filteredBreakdown.paid)} formatter={formatBDT} />
            </div>
            <span className="text-xs text-[#3DD6C6] font-medium">{settledPct}% settled</span>
          </div>
        </SpotCard>

        <SpotCard className="rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#9AA4B2]">Fines Paid</span>
            <div className="w-8 h-8 rounded-lg bg-[#D6AC62]/15 border border-[#D6AC62]/30 text-[#D6AC62] flex items-center justify-center">
              <Coins className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[#D6AC62]">
              <AnimatedNumber value={Math.round(filteredBreakdown.finePaid)} formatter={formatBDT} />
            </div>
            <span className="text-xs text-[#9AA4B2]">Late fees settled</span>
          </div>
        </SpotCard>

        <SpotCard className="rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#9AA4B2]">Outstanding</span>
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
                filteredBreakdown.outstanding > 0
                  ? 'bg-[#F06A6A]/12 border-[#F06A6A]/25 text-[#F06A6A]'
                  : 'bg-[#3FB984]/12 border-[#3FB984]/25 text-[#3FB984]'
              }`}
            >
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div
              className={`text-2xl font-bold font-mono tabular-nums ${
                filteredBreakdown.outstanding > 0 ? 'text-[#F06A6A]' : 'text-[#3FB984]'
              }`}
            >
              <AnimatedNumber value={Math.round(filteredBreakdown.outstanding)} formatter={formatBDT} />
            </div>
            <span className="text-xs text-[#9AA4B2]">
              {filteredBreakdown.outstanding === 0 ? 'Account settled' : 'Balance due'}
            </span>
          </div>
        </SpotCard>
      </div>

      {/* Interactive Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 min-w-0">
          <ChartFrame
            title="Monthly Payment & Balance Trend"
            subtitle={`Last ${chartTimelineData.length} filtered billing periods`}
            legend={[
              { key: 'Paid', label: 'Paid', color: '#5B8DEF' },
              { key: 'Due', label: 'Due', color: '#F06A6A' },
            ]}
            hiddenSeries={hiddenTrend}
            onToggleSeries={(key) => setHiddenTrend((prev) => ({ ...prev, [key]: !prev[key] }))}
            empty={chartTimelineData.length === 0}
          >
            {(isFullscreen) => (
              <div style={{ height: isFullscreen ? 420 : 220 }} className="w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartTimelineData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#2A2F3A" vertical={false} />
                    <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#9AA4B2' }} axisLine={false} tickLine={false} />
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
                    {!hiddenTrend.Paid && (
                      <Bar dataKey="Paid" fill="#5B8DEF" radius={[6, 6, 0, 0]} maxBarSize={28} />
                    )}
                    {!hiddenTrend.Due && (
                      <Bar dataKey="Due" fill="#F06A6A" radius={[6, 6, 0, 0]} maxBarSize={28} />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartFrame>
        </div>

        <div className="lg:col-span-4 min-w-0">
          <ChartFrame
            title="Payment Channel Mix"
            subtitle="bKash, Nagad, Rocket & Bank"
            legend={channelDonutData.map((c) => ({
              key: c.name,
              label: c.name,
              color: c.color,
            }))}
            hiddenSeries={hiddenChannels}
            onToggleSeries={(key) => setHiddenChannels((prev) => ({ ...prev, [key]: !prev[key] }))}
            empty={channelDonutData.length === 0}
            emptyText="No data yet"
          >
            {(isFullscreen) => (
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3">
                <div className="sm:col-span-6" style={{ height: isFullscreen ? 320 : 180 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={visibleChannels}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={isFullscreen ? 80 : 42}
                        outerRadius={isFullscreen ? 120 : 64}
                        paddingAngle={3}
                        stroke="#171A21"
                        strokeWidth={2}
                      >
                        {visibleChannels.map((c) => (
                          <Cell key={c.name} fill={c.color} />
                        ))}
                      </Pie>
                      <RechartsTooltip
                        formatter={(val) => formatBDT(Number(val || 0))}
                        contentStyle={{
                          backgroundColor: '#121419',
                          border: '1px solid #2A2F3A',
                          borderRadius: '10px',
                          fontSize: '12px',
                          color: '#EDEFF3',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="sm:col-span-6 space-y-2 text-xs">
                  {channelDonutData.map((c) => (
                    <div key={c.name} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[#9AA4B2] truncate">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                        <span className="truncate">{c.name}</span>
                      </span>
                      <span className="font-mono font-semibold text-[#EDEFF3] tabular-nums shrink-0">
                        {formatBDT(c.value)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </ChartFrame>
        </div>
      </div>

      {/* Filter Toolbar */}
      <SpotCard className="p-4 rounded-2xl">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#9AA4B2] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by month, year, or method (e.g. Rocket, bKash)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[44px] pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#0E1014] border border-[#2A2F3A] rounded-xl text-[#EDEFF3] placeholder:text-[#9AA4B2]/70 focus:outline-hidden focus:border-[#5B8DEF]"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <select
              value={selectedYearFilter}
              onChange={(e) => setSelectedYearFilter(e.target.value)}
              className="min-h-[44px] px-3 py-2 text-xs bg-[#0E1014] border border-[#2A2F3A] rounded-xl text-[#EDEFF3] focus:outline-hidden focus:border-[#5B8DEF] cursor-pointer"
            >
              <option value="all">All Years</option>
              {years.map((y) => (
                <option key={`member-year-${y}`} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>

            <select
              value={selectedMonthFilter}
              onChange={(e) => setSelectedMonthFilter(e.target.value)}
              className="min-h-[44px] px-3 py-2 text-xs bg-[#0E1014] border border-[#2A2F3A] rounded-xl text-[#EDEFF3] focus:outline-hidden focus:border-[#5B8DEF] cursor-pointer"
            >
              <option value="all">All Months</option>
              {MONTH_NAMES.map((name, idx) => (
                <option key={`member-month-${idx + 1}`} value={String(idx + 1)}>
                  {name}
                </option>
              ))}
            </select>

            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              className="min-h-[44px] px-3 py-2 text-xs bg-[#0E1014] border border-[#2A2F3A] rounded-xl text-[#EDEFF3] focus:outline-hidden focus:border-[#5B8DEF] cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="paid">Paid Only</option>
              <option value="partial">Partial Only</option>
              <option value="unpaid">Unpaid Only</option>
            </select>

            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'desc' | 'asc')}
              className="min-h-[44px] px-3 py-2 text-xs bg-[#0E1014] border border-[#2A2F3A] rounded-xl text-[#EDEFF3] focus:outline-hidden focus:border-[#5B8DEF] cursor-pointer"
            >
              <option value="desc">Newest First</option>
              <option value="asc">Oldest First</option>
            </select>
          </div>
        </div>
      </SpotCard>

      {/* Payment History Table */}
      <SpotCard className="rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#121419] text-[#9AA4B2] border-b border-[#2A2F3A]">
              <tr>
                <th className="py-3.5 px-4 font-semibold">Period</th>
                <th className="py-3.5 px-4 font-semibold text-right">Due (৳)</th>
                <th className="py-3.5 px-4 font-semibold text-right">Fine (৳)</th>
                <th className="py-3.5 px-4 font-semibold text-right">Paid (৳)</th>
                <th className="py-3.5 px-4 font-semibold text-right">Outstanding (৳)</th>
                <th className="py-3.5 px-4 font-semibold text-center">Status</th>
                <th className="py-3.5 px-4 font-semibold">Payment Date</th>
                <th className="py-3.5 px-4 font-semibold text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A2F3A]">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center text-[#9AA4B2]">
                    No payment records found matching your filters.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((d, idx) => {
                  const bd = calculateDueBreakdown(d, myMemberRecord?.shares_count);
                  const methodLabel = bd.totalPaid > 0 ? resolvePaymentMethod(d) : null;

                  return (
                    <tr
                      key={d.id || `my-due-${idx}-${d.year}-${d.month}`}
                      className="hover:bg-[#1F232C] transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-[#EDEFF3] whitespace-nowrap">
                        {getMonthName(d.month)} {d.year}
                        {d.notes && (
                          <span className="block text-xs font-normal text-[#9AA4B2] truncate max-w-[200px]">
                            {d.notes}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#EDEFF3]">
                        {formatBDT(bd.principalDue)}
                      </td>

                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#D6AC62]">
                        {bd.fineDue > 0 ? (
                          <span>
                            {formatBDT(bd.fineDue)}
                            {bd.finePaid > 0 && (
                              <span className="block text-xs text-[#3DD6C6]">
                                Paid: {formatBDT(bd.finePaid)}
                              </span>
                            )}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>

                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#3FB984]">
                        {formatBDT(bd.totalPaid)}
                      </td>

                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#F06A6A]">
                        {bd.totalOutstanding > 0 ? formatBDT(bd.totalOutstanding) : '—'}
                      </td>

                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <StatusBadge status={d.status} size="sm" />
                      </td>

                      <td className="py-3 px-4 font-mono text-[#9AA4B2] whitespace-nowrap tabular-nums">
                        <span>{d.paid_at ? formatDate(d.paid_at) : 'Unpaid'}</span>
                        {methodLabel && (
                          <span className="block text-xs font-sans font-semibold text-[#5B8DEF]">
                            {methodLabel}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {bd.totalPaid > 0 || d.proof_image_url ? (
                          <div className="flex items-center justify-end gap-1.5">
                            {d.proof_image_url && (
                              <button
                                type="button"
                                onClick={() =>
                                  setProofPreview({
                                    url: d.proof_image_url!,
                                    title: `Payment Proof — ${getMonthName(d.month)} ${d.year}`,
                                    subtitle: `${methodLabel || 'Payment'} · ${formatBDT(bd.totalPaid)}`,
                                  })
                                }
                                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#D6AC62] hover:bg-[#D6AC62]/15 rounded-xl cursor-pointer transition-colors"
                                title="View Payment Proof Image"
                              >
                                <ImageIcon className="w-4 h-4" />
                              </button>
                            )}
                            {bd.totalPaid > 0 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const payload = buildPaymentReceiptPayload(
                                      d,
                                      myMemberRecord,
                                      'Authorized Club Treasurer'
                                    );
                                    downloadPaymentReceiptImage(payload, crestImage);
                                  }}
                                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#5B8DEF] hover:bg-[#5B8DEF]/15 rounded-xl cursor-pointer transition-colors"
                                  title="Download Receipt Image (PNG)"
                                >
                                  <ImageDown className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setReceiptDue(d)}
                                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#3DD6C6] hover:bg-[#3DD6C6]/15 rounded-xl cursor-pointer transition-colors"
                                  title="Preview / Print Official Receipt"
                                >
                                  <Receipt className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        ) : (
                          <span className="text-[#9AA4B2]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </SpotCard>

      <PaymentReceiptModal
        due={receiptDue}
        member={myMemberRecord}
        onClose={() => setReceiptDue(null)}
      />

      <ProofImageModal
        target={proofPreview}
        onClose={() => setProofPreview(null)}
      />
    </PageTransition>
  );
};
