import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Area,
  AreaChart,
  Brush,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, Clock, CreditCard, Edit2, Receipt, AlertCircle } from 'lucide-react';
import { AuditLogEntry, MonthlyDue } from '../../../types';
import { calculateDueBreakdown, MonthlyDueWithMeta } from '../../../utils/fineCalculator';
import { formatBDT, formatDate, getMonthName } from '../../../utils/formatters';
import { resolvePaymentMethod } from '../../../utils/receiptGenerator';
import { AnimatedNumber, ChartFrame, SpotCard } from './AnalyticsPrimitives';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface ProgressRingStat {
  label: string;
  value: string;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'accent' | 'brass';
}

export const ProgressRingHero: React.FC<{
  idSuffix: string;
  badgeText: string;
  title: string;
  subtitle: string;
  percentage: number;
  centerLabel: string;
  centerValue: number;
  centerFormatter?: (val: number) => string;
  centerSubtext?: string;
  gradientColors?: [string, string, string];
  stats?: ProgressRingStat[];
  rightSlot?: React.ReactNode;
  pulseStamp?: number;
}> = ({
  idSuffix,
  badgeText,
  title,
  subtitle,
  percentage,
  centerLabel,
  centerValue,
  centerFormatter = (v) => formatBDT(Math.round(v)),
  centerSubtext,
  gradientColors = ['#5B8DEF', '#3DD6C6', '#9B8CFF'],
  stats = [],
  rightSlot,
  pulseStamp = 0,
}) => {
  const prefersReduced = useReducedMotion();
  const [flashing, setFlashing] = useState(false);

  useEffect(() => {
    if (!pulseStamp) return;
    setFlashing(true);
    const t = window.setTimeout(() => setFlashing(false), 1650);
    return () => window.clearTimeout(t);
  }, [pulseStamp]);

  const clamped = Math.max(0, Math.min(100, Number.isFinite(percentage) ? percentage : 0));
  const ringRadius = 64;
  const circumference = 2 * Math.PI * ringRadius;
  const targetOffset = circumference * (1 - clamped / 100);
  const gradId = `adm-ring-grad-${idSuffix}`;
  const shineId = `adm-ring-shine-${idSuffix}`;

  const toneClass = (tone?: ProgressRingStat['tone']) => {
    switch (tone) {
      case 'success':
        return 'text-[#3FB984]';
      case 'warning':
        return 'text-[#E5A84B]';
      case 'danger':
        return 'text-[#F06A6A]';
      case 'accent':
        return 'text-[#3DD6C6]';
      case 'brass':
        return 'text-[#D6AC62]';
      default:
        return 'text-[#EDEFF3]';
    }
  };

  return (
    <section
      className={`relative overflow-hidden rounded-2xl border border-[#2A2F3A] bg-[#171A21] p-4 sm:p-6 ${
        flashing ? 'adm-card-flash' : ''
      }`}
    >
      {/* Subtle aurora strictly behind hero card */}
      <div
        aria-hidden="true"
        className="adm-aurora-blob pointer-events-none absolute -top-24 -left-16 w-72 h-72 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(91,141,239,0.2) 0%, rgba(61,214,198,0.1) 48%, transparent 74%)',
          filter: 'blur(36px)',
        }}
      />
      <div
        aria-hidden="true"
        className="adm-aurora-blob pointer-events-none absolute -bottom-24 right-12 w-80 h-64 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(155,140,255,0.15) 0%, rgba(214,172,98,0.08) 52%, transparent 76%)',
          filter: 'blur(38px)',
          animationDelay: '-5s',
        }}
      />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0 flex-1">
          {/* Animated Progress Ring */}
          <div className="relative w-[156px] h-[156px] shrink-0 mx-auto sm:mx-0 flex items-center justify-center">
            <div
              aria-hidden="true"
              className="adm-pulse-breathe absolute inset-3 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(61,214,198,0.13) 0%, rgba(91,141,239,0.07) 52%, transparent 76%)',
              }}
            />
            <svg
              viewBox="0 0 156 156"
              className="w-[156px] h-[156px] -rotate-90"
              role="img"
              aria-label={`${centerLabel}: ${centerFormatter(centerValue)}, ${Math.round(clamped)}%`}
            >
              <defs>
                <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={gradientColors[0]} />
                  <stop offset="55%" stopColor={gradientColors[1]} />
                  <stop offset="100%" stopColor={gradientColors[2]} />
                </linearGradient>
                <linearGradient id={shineId} x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0)" />
                  <stop offset="50%" stopColor="rgba(255,255,255,0.85)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                </linearGradient>
              </defs>
              <circle
                cx="78"
                cy="78"
                r={ringRadius}
                fill="none"
                stroke="#2A2F3A"
                strokeWidth="10"
              />
              <motion.circle
                cx="78"
                cy="78"
                r={ringRadius}
                fill="none"
                stroke={`url(#${gradId})`}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={
                  prefersReduced
                    ? { strokeDashoffset: targetOffset }
                    : { strokeDashoffset: circumference }
                }
                animate={{ strokeDashoffset: targetOffset }}
                transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
              />
              {!prefersReduced && clamped > 4 && (
                <motion.circle
                  cx="78"
                  cy="78"
                  r={ringRadius}
                  fill="none"
                  stroke={`url(#${shineId})`}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={`24 ${circumference}`}
                  initial={{ strokeDashoffset: 0 }}
                  animate={{ strokeDashoffset: -circumference * (clamped / 100) }}
                  transition={{
                    duration: 3.6,
                    repeat: Infinity,
                    repeatDelay: 1.2,
                    ease: 'easeInOut',
                  }}
                />
              )}
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 pointer-events-none">
              <span className="text-[11px] text-[#9AA4B2] leading-tight">{centerLabel}</span>
              <AnimatedNumber
                value={centerValue}
                formatter={centerFormatter}
                className="text-[16px] sm:text-[17px] font-semibold text-[#EDEFF3] leading-tight mt-0.5"
              />
              <span className="text-[12px] font-medium text-[#3DD6C6] tabular-nums mt-0.5">
                {centerSubtext || `${Math.round(clamped)}%`}
              </span>
            </div>
          </div>

          {/* Copy + Key Metrics */}
          <div className="min-w-0 space-y-2.5 text-center sm:text-left flex-1">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-[12px]">
              <span className="text-[#3DD6C6] font-semibold">{badgeText}</span>
              <span aria-hidden="true" className="text-[#9AA4B2]">·</span>
              <span className="text-[#9AA4B2] tabular-nums">{Math.round(clamped)}% complete</span>
            </div>
            <div>
              <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.02em] text-[#EDEFF3] leading-snug">
                {title}
              </h2>
              <p className="text-[13px] text-[#9AA4B2] mt-0.5">{subtitle}</p>
            </div>

            {stats.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-[#2A2F3A]/80">
                {stats.map((st) => (
                  <div key={st.label} className="min-w-0">
                    <span className="block text-[11px] text-[#9AA4B2] truncate">{st.label}</span>
                    <span
                      className={`block text-[13px] sm:text-[14px] font-semibold tabular-nums truncate ${toneClass(
                        st.tone
                      )}`}
                    >
                      {st.value}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>
    </section>
  );
};

export const MemberMonthHeatmap: React.FC<{
  ledger: MonthlyDueWithMeta[];
  sharesCount: number;
  canEditAdmin: boolean;
  pulseStamp?: number;
  onSelectCycle: (entry: MonthlyDueWithMeta) => void;
}> = ({ ledger, sharesCount, canEditAdmin, pulseStamp = 0, onSelectCycle }) => {
  const { years, grid } = useMemo(() => {
    const map = new Map<string, MonthlyDueWithMeta>();
    const yrSet = new Set<number>();
    ledger.forEach((d) => {
      yrSet.add(d.year);
      map.set(`${d.year}-${d.month}`, d);
    });
    const sortedYears = Array.from(yrSet).sort((a, b) => b - a);
    return { years: sortedYears, grid: map };
  }, [ledger]);

  const statusMeta = (entry?: MonthlyDueWithMeta) => {
    if (!entry) {
      return {
        label: 'N/A',
        bg: 'bg-[#1F232C]/45 border-[#2A2F3A]/60 text-[#5A6272]',
      };
    }
    if (entry.status === 'paid') {
      return {
        label: 'Paid',
        bg: 'bg-[#3FB984]/20 border-[#3FB984]/50 text-[#3FB984] hover:bg-[#3FB984]/30',
      };
    }
    if (entry.status === 'partial') {
      return {
        label: 'Partial',
        bg: 'bg-[#E5A84B]/20 border-[#E5A84B]/50 text-[#E5A84B] hover:bg-[#E5A84B]/30',
      };
    }
    return {
      label: 'Unpaid',
      bg: 'bg-[#F06A6A]/18 border-[#F06A6A]/45 text-[#F06A6A] hover:bg-[#F06A6A]/28',
    };
  };

  return (
    <ChartFrame
      title="Monthly Contribution Heatmap"
      subtitle={
        canEditAdmin
          ? 'Year-by-month payment history — click any active cycle to record or edit'
          : 'Year-by-month payment status across every billing cycle'
      }
      legend={[
        { key: 'paid', label: 'Paid', color: '#3FB984' },
        { key: 'partial', label: 'Partial', color: '#E5A84B' },
        { key: 'unpaid', label: 'Unpaid', color: '#F06A6A' },
      ]}
      empty={years.length === 0}
      delay={0.08}
      pulseStamp={pulseStamp}
    >
      {() => (
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[640px] space-y-2">
            {/* Month Column Headers */}
            <div className="grid grid-cols-[64px_repeat(12,minmax(0,1fr))] gap-1.5 px-0.5">
              <div className="text-[11px] font-medium text-[#9AA4B2]">Year</div>
              {SHORT_MONTHS.map((m) => (
                <div key={m} className="text-center text-[11px] font-medium text-[#9AA4B2]">
                  {m}
                </div>
              ))}
            </div>

            {/* Rows per Fiscal Year */}
            {years.map((yr) => (
              <div
                key={yr}
                className="grid grid-cols-[64px_repeat(12,minmax(0,1fr))] gap-1.5 items-center"
              >
                <div className="text-[12px] font-semibold font-mono text-[#EDEFF3] tabular-nums">
                  {yr}
                </div>
                {SHORT_MONTHS.map((mLabel, idx) => {
                  const monthNum = idx + 1;
                  const entry = grid.get(`${yr}-${monthNum}`);
                  const meta = statusMeta(entry);
                  const bd = entry ? calculateDueBreakdown(entry, sharesCount) : null;
                  const interactive = Boolean(entry && canEditAdmin);

                  return (
                    <button
                      key={`${yr}-${monthNum}`}
                      type="button"
                      disabled={!entry || !canEditAdmin}
                      onClick={() => entry && onSelectCycle(entry)}
                      title={
                        entry && bd
                          ? `${mLabel} ${yr} · ${meta.label} · Paid ${formatBDT(bd.totalPaid)}${
                              bd.totalOutstanding > 0 ? ` · Due ${formatBDT(bd.totalOutstanding)}` : ''
                            }`
                          : `${mLabel} ${yr} · Not eligible`
                      }
                      className={`h-9 sm:h-10 rounded-lg border text-[11px] font-semibold transition-all tabular-nums flex flex-col items-center justify-center leading-tight ${
                        meta.bg
                      } ${
                        interactive
                          ? 'cursor-pointer hover:-translate-y-0.5'
                          : 'cursor-default'
                      }`}
                    >
                      <span>{entry ? (entry.status === 'paid' ? '✓' : entry.status === 'partial' ? '◐' : '×') : '—'}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </ChartFrame>
  );
};

export const MemberPaymentTimeline: React.FC<{
  dues: MonthlyDue[];
  sharesCount: number;
  canEditAdmin: boolean;
  pulseStamp?: number;
  onOpenReceipt: (due: MonthlyDue) => void;
  onEditDue: (due: MonthlyDue) => void;
}> = ({ dues, sharesCount, canEditAdmin, pulseStamp = 0, onOpenReceipt, onEditDue }) => {
  const [expanded, setExpanded] = useState(false);

  const timelineItems = useMemo(() => {
    return dues
      .filter((d) => Number(d.amount_paid || 0) > 0 || Number(d.fine_paid || 0) > 0)
      .slice()
      .sort((a, b) => {
        const aTime = a.paid_at ? new Date(a.paid_at).getTime() : a.year * 10000 + a.month * 100;
        const bTime = b.paid_at ? new Date(b.paid_at).getTime() : b.year * 10000 + b.month * 100;
        return bTime - aTime;
      });
  }, [dues]);

  const visible = expanded ? timelineItems : timelineItems.slice(0, 8);

  return (
    <SpotCard delay={0.12} pulseStamp={pulseStamp} className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#2A2F3A]">
        <div>
          <h3 className="text-[14px] sm:text-[15px] font-semibold text-[#EDEFF3] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#5B8DEF]" />
            <span>Payment Timeline</span>
          </h3>
          <p className="text-[12px] text-[#9AA4B2] mt-0.5">
            Chronological settlement history from recorded ledger entries
          </p>
        </div>
        <span className="text-[12px] font-medium text-[#9AA4B2] tabular-nums">
          {timelineItems.length} recorded {timelineItems.length === 1 ? 'payment' : 'payments'}
        </span>
      </div>

      {timelineItems.length === 0 ? (
        <div className="py-10 text-center space-y-1.5">
          <AlertCircle className="w-6 h-6 text-[#5A6272] mx-auto" />
          <p className="text-[13px] font-medium text-[#9AA4B2]">No data yet</p>
          <p className="text-[12px] text-[#5A6272]">
            Recorded payments for this member will appear here chronologically.
          </p>
        </div>
      ) : (
        <div className="relative pl-6 space-y-3">
          {/* Vertical timeline rail */}
          <span
            aria-hidden="true"
            className="absolute left-[9px] top-2 bottom-2 w-px bg-[#2A2F3A]"
          />

          {visible.map((due, idx) => {
            const bd = calculateDueBreakdown(due, sharesCount);
            const method = resolvePaymentMethod(due);
            const isFull = due.status === 'paid';

            return (
              <motion.div
                key={due.id}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25, delay: Math.min(idx * 0.03, 0.25) }}
                className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl border border-[#2A2F3A] bg-[#121419]/80 hover:bg-[#1F232C]/80 transition-colors"
              >
                {/* Node dot */}
                <span
                  aria-hidden="true"
                  className={`absolute -left-[20px] top-4 w-3 h-3 rounded-full border-2 border-[#171A21] ${
                    isFull ? 'bg-[#3FB984]' : 'bg-[#E5A84B]'
                  }`}
                />

                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold text-[#EDEFF3]">
                      {getMonthName(due.month)} {due.year}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                        isFull
                          ? 'bg-[#3FB984]/12 text-[#3FB984]'
                          : 'bg-[#E5A84B]/12 text-[#E5A84B]'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {isFull ? 'Paid' : 'Partial'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#9AA4B2]">
                      <CreditCard className="w-3 h-3 text-[#5B8DEF]" />
                      {method}
                    </span>
                  </div>
                  <div className="text-[12px] text-[#9AA4B2] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                    <span>{due.paid_at ? formatDate(due.paid_at) : 'Date pending'}</span>
                    {bd.finePaid > 0 && (
                      <span className="text-[#D6AC62]">· Incl. {formatBDT(bd.finePaid)} fine</span>
                    )}
                    {due.notes && <span className="truncate max-w-[260px]">· {due.notes}</span>}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                  <span className="text-[14px] font-semibold font-mono text-[#3DD6C6] tabular-nums">
                    {formatBDT(bd.totalPaid)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onOpenReceipt(due)}
                      className="p-2 min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg border border-[#2A2F3A] bg-[#171A21] text-[#9AA4B2] hover:text-[#EDEFF3] hover:bg-[#1F232C] transition-colors cursor-pointer"
                      title="Open official receipt"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                    </button>
                    {canEditAdmin && (
                      <button
                        type="button"
                        onClick={() => onEditDue(due)}
                        className="p-2 min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg border border-[#2A2F3A] bg-[#171A21] text-[#9AA4B2] hover:text-[#5B8DEF] hover:bg-[#1F232C] transition-colors cursor-pointer"
                        title="Edit payment entry"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}

          {timelineItems.length > 8 && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="mt-1 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#5B8DEF] hover:text-[#7CA7FF] cursor-pointer"
            >
              {expanded
                ? 'Show latest 8 payments'
                : `Show all ${timelineItems.length} payments`}
            </button>
          )}
        </div>
      )}
    </SpotCard>
  );
};

export interface FineTrendPoint {
  label: string;
  Charged: number;
  Collected: number;
  Pending: number;
}

export const FineTrendChart: React.FC<{
  data: FineTrendPoint[];
  pulseStamp?: number;
}> = ({ data, pulseStamp = 0 }) => {
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const toggleSeries = (k: string) => setHidden((prev) => ({ ...prev, [k]: !prev[k] }));

  return (
    <ChartFrame
      title="Fine Assessment vs Collection Trend"
      subtitle="Monthly late fees charged, collected, and still pending across billing cycles"
      legend={[
        { key: 'Charged', label: 'Charged', color: '#9B8CFF' },
        { key: 'Collected', label: 'Collected', color: '#3DD6C6' },
        { key: 'Pending', label: 'Pending', color: '#F06A6A' },
      ]}
      hiddenSeries={hidden}
      onToggleSeries={toggleSeries}
      empty={data.length === 0}
      delay={0.08}
      pulseStamp={pulseStamp}
    >
      {(isFs) => (
        <div className={`w-full ${isFs ? 'h-[400px]' : 'h-[235px]'}`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 12, left: -8, bottom: 4 }}>
              <defs>
                <linearGradient id="fineChargedGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#9B8CFF" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#9B8CFF" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="fineCollectedGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3DD6C6" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#3DD6C6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(154,164,178,0.14)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#9AA4B2' }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fontSize: 12, fill: '#9AA4B2' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `৳${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
              />
              <RechartsTooltip
                content={({ active, label, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  return (
                    <div className="rounded-xl border border-[#2A2F3A] bg-[#121419] px-3.5 py-2.5 text-[12px] text-[#EDEFF3] min-w-[165px]">
                      <p className="font-semibold pb-1.5 mb-1.5 border-b border-[#2A2F3A]">{label}</p>
                      <div className="space-y-1 tabular-nums">
                        {payload.map((entry) => (
                          <div key={String(entry.name)} className="flex items-center justify-between gap-3">
                            <span className="flex items-center gap-1.5 text-[#9AA4B2]">
                              <span
                                className="w-2.5 h-2.5 rounded-[3px]"
                                style={{ backgroundColor: entry.color }}
                              />
                              {entry.name}
                            </span>
                            <span className="font-semibold">{formatBDT(Number(entry.value || 0))}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }}
              />
              {!hidden.Charged && (
                <Area
                  type="monotone"
                  dataKey="Charged"
                  stroke="#9B8CFF"
                  strokeWidth={2}
                  fill="url(#fineChargedGrad)"
                  animationDuration={800}
                />
              )}
              {!hidden.Collected && (
                <Area
                  type="monotone"
                  dataKey="Collected"
                  stroke="#3DD6C6"
                  strokeWidth={2.2}
                  fill="url(#fineCollectedGrad)"
                  animationDuration={800}
                />
              )}
              {!hidden.Pending && (
                <Area
                  type="monotone"
                  dataKey="Pending"
                  stroke="#F06A6A"
                  strokeWidth={1.8}
                  strokeDasharray="4 4"
                  fill="transparent"
                  animationDuration={800}
                />
              )}
              {data.length > 6 && (
                <Brush dataKey="label" height={20} stroke="#2A2F3A" fill="#121419" travellerWidth={8} />
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartFrame>
  );
};

export const CollectionCalendarHeatmap: React.FC<{
  dues: MonthlyDue[];
  activeYear?: string;
  activeMonth?: string;
  pulseStamp?: number;
  onSelectPeriod?: (year: number, month: number) => void;
}> = ({ dues, activeYear = 'all', activeMonth = 'all', pulseStamp = 0, onSelectPeriod }) => {
  const { years, cells, maxAmount, grandTotal, totalPayments } = useMemo(() => {
    const map = new Map<string, { amount: number; count: number }>();
    const yrSet = new Set<number>();
    let maxVal = 0;
    let total = 0;
    let countAll = 0;

    dues.forEach((d) => {
      const bd = calculateDueBreakdown(d, d.member?.shares_count);
      yrSet.add(d.year);
      if (bd.totalPaid > 0) {
        const key = `${d.year}-${d.month}`;
        const cur = map.get(key) || { amount: 0, count: 0 };
        cur.amount += bd.totalPaid;
        cur.count += 1;
        map.set(key, cur);
        if (cur.amount > maxVal) maxVal = cur.amount;
        total += bd.totalPaid;
        countAll += 1;
      }
    });

    return {
      years: Array.from(yrSet).sort((a, b) => b - a),
      cells: map,
      maxAmount: maxVal,
      grandTotal: total,
      totalPayments: countAll,
    };
  }, [dues]);

  const cellStyle = (amount: number): string => {
    if (amount <= 0 || maxAmount <= 0) {
      return 'bg-[#121419] border-[#2A2F3A]/70 text-[#5A6272] hover:border-[#5B8DEF]/40';
    }
    const ratio = amount / maxAmount;
    if (ratio >= 0.78) {
      return 'bg-[#3DD6C6]/35 border-[#3DD6C6]/65 text-[#EDEFF3] hover:bg-[#3DD6C6]/45';
    }
    if (ratio >= 0.5) {
      return 'bg-[#5B8DEF]/30 border-[#5B8DEF]/55 text-[#EDEFF3] hover:bg-[#5B8DEF]/40';
    }
    if (ratio >= 0.25) {
      return 'bg-[#5B8DEF]/18 border-[#5B8DEF]/40 text-[#EDEFF3] hover:bg-[#5B8DEF]/28';
    }
    return 'bg-[#9B8CFF]/15 border-[#9B8CFF]/35 text-[#EDEFF3] hover:bg-[#9B8CFF]/25';
  };

  return (
    <ChartFrame
      title="Collection Calendar Heatmap"
      subtitle={`Intensity by total collected per billing cycle · ${formatBDT(grandTotal)} across ${totalPayments} settled records${onSelectPeriod ? ' (click a cell to filter)' : ''}`}
      legend={[
        { key: 'low', label: 'Low', color: '#9B8CFF' },
        { key: 'mid', label: 'Moderate', color: '#5B8DEF' },
        { key: 'high', label: 'Peak', color: '#3DD6C6' },
      ]}
      empty={years.length === 0}
      delay={0.04}
      pulseStamp={pulseStamp}
    >
      {() => (
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[680px] space-y-2">
            <div className="grid grid-cols-[64px_repeat(12,minmax(0,1fr))] gap-1.5 px-0.5">
              <div className="text-[11px] font-medium text-[#9AA4B2]">Year</div>
              {SHORT_MONTHS.map((m) => (
                <div key={m} className="text-center text-[11px] font-medium text-[#9AA4B2]">
                  {m}
                </div>
              ))}
            </div>

            {years.map((yr) => (
              <div
                key={yr}
                className="grid grid-cols-[64px_repeat(12,minmax(0,1fr))] gap-1.5 items-center"
              >
                <div className="text-[12px] font-semibold font-mono text-[#EDEFF3] tabular-nums">
                  {yr}
                </div>
                {SHORT_MONTHS.map((mLabel, idx) => {
                  const monthNum = idx + 1;
                  const cell = cells.get(`${yr}-${monthNum}`);
                  const amt = cell?.amount || 0;
                  const isSelected =
                    activeYear === String(yr) && activeMonth === String(monthNum);

                  return (
                    <button
                      key={`${yr}-${monthNum}`}
                      type="button"
                      onClick={() => onSelectPeriod?.(yr, monthNum)}
                      title={
                        amt > 0
                          ? `${mLabel} ${yr} · ${formatBDT(amt)} (${cell?.count || 0} payments)`
                          : `${mLabel} ${yr} · No collections recorded`
                      }
                      className={`h-11 rounded-lg border px-1 transition-all flex flex-col items-center justify-center leading-tight tabular-nums ${cellStyle(
                        amt
                      )} ${
                        isSelected ? 'ring-2 ring-[#D6AC62] border-[#D6AC62]' : ''
                      } ${onSelectPeriod ? 'cursor-pointer hover:-translate-y-0.5' : 'cursor-default'}`}
                    >
                      <span className="text-[10px] font-semibold">
                        {amt > 0
                          ? amt >= 1000
                            ? `৳${Math.round(amt / 1000)}k`
                            : `৳${Math.round(amt)}`
                          : '—'}
                      </span>
                      {cell && cell.count > 0 && (
                        <span className="text-[9px] opacity-75">{cell.count}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </ChartFrame>
  );
};

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const AuditActivityHeatmap: React.FC<{
  logs: AuditLogEntry[];
  activeDate?: string | null;
  pulseStamp?: number;
  onSelectDate?: (isoDate: string | null) => void;
}> = ({ logs, activeDate = null, pulseStamp = 0, onSelectDate }) => {
  const { weeks, maxCount, activeDays, peakLabel } = useMemo(() => {
    const counts = new Map<string, { total: number; inserts: number; updates: number; deletes: number; other: number }>();

    logs.forEach((l) => {
      if (!l.created_at) return;
      const d = new Date(l.created_at);
      if (Number.isNaN(d.getTime())) return;
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const cur = counts.get(iso) || { total: 0, inserts: 0, updates: 0, deletes: 0, other: 0 };
      cur.total += 1;
      if (l.action === 'INSERT') cur.inserts += 1;
      else if (l.action === 'UPDATE') cur.updates += 1;
      else if (l.action === 'DELETE') cur.deletes += 1;
      else cur.other += 1;
      counts.set(iso, cur);
    });

    // Build 12 full weeks ending on the latest Saturday on or after the newest log (or today)
    const today = new Date();
    const newestLogTime = logs.reduce((max, l) => {
      const t = new Date(l.created_at).getTime();
      return Number.isFinite(t) && t > max ? t : max;
    }, today.getTime());
    const anchor = new Date(newestLogTime);
    anchor.setHours(0, 0, 0, 0);
    const endSat = new Date(anchor);
    endSat.setDate(anchor.getDate() + (6 - anchor.getDay()));

    const totalWeeks = 12;
    const startSun = new Date(endSat);
    startSun.setDate(endSat.getDate() - (totalWeeks * 7 - 1));

    const builtWeeks: Array<{
      monthLabel: string;
      days: Array<{
        iso: string;
        dayLabel: string;
        total: number;
        inserts: number;
        updates: number;
        deletes: number;
        other: number;
        isFuture: boolean;
      }>;
    }> = [];

    let maxVal = 0;
    let peak = '';
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);
    let lastMonth = -1;

    for (let w = 0; w < totalWeeks; w += 1) {
      const days: (typeof builtWeeks)[number]['days'] = [];
      let label = '';
      for (let d = 0; d < 7; d += 1) {
        const curDate = new Date(startSun);
        curDate.setDate(startSun.getDate() + w * 7 + d);
        const iso = `${curDate.getFullYear()}-${String(curDate.getMonth() + 1).padStart(2, '0')}-${String(
          curDate.getDate()
        ).padStart(2, '0')}`;
        const bucket = counts.get(iso) || { total: 0, inserts: 0, updates: 0, deletes: 0, other: 0 };
        if (d === 0 && curDate.getMonth() !== lastMonth) {
          label = `${SHORT_MONTHS[curDate.getMonth()]} ${String(curDate.getFullYear()).slice(-2)}`;
          lastMonth = curDate.getMonth();
        }
        if (bucket.total > maxVal) {
          maxVal = bucket.total;
          peak = `${SHORT_MONTHS[curDate.getMonth()]} ${curDate.getDate()} (${bucket.total})`;
        }
        days.push({
          iso,
          dayLabel: `${SHORT_MONTHS[curDate.getMonth()]} ${curDate.getDate()}, ${curDate.getFullYear()}`,
          ...bucket,
          isFuture: curDate.getTime() > todayEnd.getTime(),
        });
      }
      builtWeeks.push({ monthLabel: label, days });
    }

    return {
      weeks: builtWeeks,
      maxCount: maxVal,
      activeDays: counts.size,
      peakLabel: peak,
    };
  }, [logs]);

  const cellClass = (total: number, isFuture: boolean) => {
    if (isFuture) return 'bg-[#121419]/40 border-[#2A2F3A]/35 opacity-45';
    if (total <= 0 || maxCount <= 0) {
      return 'bg-[#121419] border-[#2A2F3A]/75 hover:border-[#5B8DEF]/45';
    }
    const ratio = total / maxCount;
    if (ratio >= 0.75) {
      return 'bg-[#3DD6C6]/45 border-[#3DD6C6]/80 hover:bg-[#3DD6C6]/60';
    }
    if (ratio >= 0.45) {
      return 'bg-[#5B8DEF]/40 border-[#5B8DEF]/70 hover:bg-[#5B8DEF]/55';
    }
    if (ratio >= 0.2) {
      return 'bg-[#5B8DEF]/22 border-[#5B8DEF]/45 hover:bg-[#5B8DEF]/35';
    }
    return 'bg-[#9B8CFF]/22 border-[#9B8CFF]/45 hover:bg-[#9B8CFF]/35';
  };

  return (
    <ChartFrame
      title="Audit Activity Heatmap"
      subtitle={
        logs.length > 0
          ? `12-week event density across ${activeDays} active day${activeDays === 1 ? '' : 's'}${
              peakLabel ? ` · Peak: ${peakLabel}` : ''
            }${onSelectDate ? ' (click a day to filter)' : ''}`
          : '12-week tamper-evident event activity density'
      }
      headerRight={
        activeDate && onSelectDate ? (
          <button
            type="button"
            onClick={() => onSelectDate(null)}
            className="px-2.5 py-1 text-[12px] font-medium rounded-lg border border-[#D6AC62]/45 bg-[#D6AC62]/15 text-[#D6AC62] hover:bg-[#D6AC62]/25 transition-colors cursor-pointer whitespace-nowrap"
          >
            Clear {activeDate}
          </button>
        ) : undefined
      }
      legend={[
        { key: 'low', label: 'Low', color: '#9B8CFF' },
        { key: 'mid', label: 'Active', color: '#5B8DEF' },
        { key: 'high', label: 'Peak', color: '#3DD6C6' },
      ]}
      empty={logs.length === 0}
      delay={0.04}
      pulseStamp={pulseStamp}
    >
      {() => (
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[620px] space-y-1.5">
            {/* Month labels row */}
            <div className="grid grid-cols-[42px_repeat(12,minmax(0,1fr))] gap-1.5 items-end">
              <div />
              {weeks.map((w, idx) => (
                <div
                  key={`wk-lbl-${idx}`}
                  className="text-[11px] font-medium text-[#9AA4B2] truncate"
                >
                  {w.monthLabel}
                </div>
              ))}
            </div>

            {/* Weekday rows */}
            {WEEKDAY_LABELS.map((dayName, rowIdx) => (
              <div
                key={dayName}
                className="grid grid-cols-[42px_repeat(12,minmax(0,1fr))] gap-1.5 items-center"
              >
                <div className="text-[11px] font-medium text-[#9AA4B2]">{dayName}</div>
                {weeks.map((w, colIdx) => {
                  const cell = w.days[rowIdx];
                  const isSelected = activeDate === cell.iso;
                  return (
                    <button
                      key={`${colIdx}-${cell.iso}`}
                      type="button"
                      disabled={cell.isFuture || !onSelectDate}
                      onClick={() => {
                        if (!onSelectDate || cell.isFuture) return;
                        onSelectDate(isSelected ? null : cell.iso);
                      }}
                      title={
                        cell.total > 0
                          ? `${cell.dayLabel} · ${cell.total} events (${cell.inserts} created, ${cell.updates} updated, ${cell.deletes} deleted${
                              cell.other > 0 ? `, ${cell.other} security` : ''
                            })`
                          : `${cell.dayLabel} · No events recorded`
                      }
                      className={`h-7 rounded-md border transition-all flex items-center justify-center text-[11px] font-semibold tabular-nums text-[#EDEFF3] ${cellClass(
                        cell.total,
                        cell.isFuture
                      )} ${
                        isSelected ? 'ring-2 ring-[#D6AC62] border-[#D6AC62]' : ''
                      } ${
                        !cell.isFuture && onSelectDate
                          ? 'cursor-pointer hover:-translate-y-0.5'
                          : 'cursor-default'
                      }`}
                    >
                      {cell.total > 0 ? cell.total : ''}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </ChartFrame>
  );
};
