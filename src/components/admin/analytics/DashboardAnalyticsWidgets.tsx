import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  AreaChart,
  Area,
  Bar,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Brush,
  PieChart,
  Pie,
  Cell,
  ReferenceLine,
} from 'recharts';
import { Member, MonthSummary, MonthlyDue, ClubNotification } from '../../../types';
import { formatBDT, formatDate, getMonthName, normalizePaymentMethod } from '../../../utils/formatters';
import { resolvePaymentMethod } from '../../../utils/receiptGenerator';
import { calculateDueBreakdown } from '../../../utils/fineCalculator';
import { LiveActivityEvent } from '../../../contexts/AdminRealtimeContext';
import {
  AnimatedNumber,
  ChartFrame,
  MemberAvatar,
  SpotCard,
} from './AnalyticsPrimitives';
import {
  Activity,
  ArrowUpRight,
  CreditCard,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';

const GRID_STROKE = 'rgba(154, 164, 178, 0.14)';
const AXIS_COLOR = '#9AA4B2';
const COLOR_BLUE = '#5B8DEF';
const COLOR_TEAL = '#3DD6C6';
const COLOR_VIOLET = '#9B8CFF';
const COLOR_BRASS = '#D6AC62';
const COLOR_SUCCESS = '#3FB984';
const COLOR_WARNING = '#E5A84B';
const COLOR_DANGER = '#F06A6A';

const DarkTooltipBox: React.FC<{
  title: string;
  rows: Array<{ label: string; value: string; color?: string; bold?: boolean }>;
}> = ({ title, rows }) => (
  <div className="rounded-xl bg-[#121419] border border-[#2A2F3A] px-3.5 py-2.5 text-[12px] text-[#EDEFF3] min-w-[185px]">
    <div className="pb-1.5 mb-1.5 border-b border-[#2A2F3A] font-semibold text-[#EDEFF3]">
      {title}
    </div>
    <div className="space-y-1 tabular-nums">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#9AA4B2]">
            {r.color && (
              <span
                className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                style={{ backgroundColor: r.color }}
              />
            )}
            <span>{r.label}</span>
          </span>
          <span className={r.bold ? 'font-semibold text-[#EDEFF3]' : 'font-medium text-[#EDEFF3]'}>
            {r.value}
          </span>
        </div>
      ))}
    </div>
  </div>
);

/* --------------------------------------------------------------------------
 * 1. Compact KPI Card with Rolling Number, Period Delta & Real Sparkline
 * -------------------------------------------------------------------------- */
export const KpiSparkCard: React.FC<{
  label: string;
  value: number;
  formatter?: (v: number) => string;
  sublabel?: string;
  changePct?: number | null;
  changeLabel?: string;
  sparkData: number[];
  sparkColor: string;
  positiveIsGood?: boolean;
  delay?: number;
  pulseStamp?: number;
}> = ({
  label,
  value,
  formatter = (v) => formatBDT(Math.round(v)),
  sublabel,
  changePct = null,
  changeLabel,
  sparkData,
  sparkColor,
  positiveIsGood = true,
  delay = 0,
  pulseStamp = 0,
}) => {
  const safeId = useMemo(
    () => `spark-${label.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    [label]
  );
  const chartPoints = useMemo(
    () => sparkData.map((v, i) => ({ i, v })),
    [sparkData]
  );
  const hasSpark = sparkData.some((v) => v > 0);

  const isPositive = changePct !== null ? changePct >= 0 : true;
  const isGood = positiveIsGood ? isPositive : !isPositive;
  const badgeColor =
    changePct === null
      ? '#9AA4B2'
      : isGood
      ? COLOR_SUCCESS
      : COLOR_DANGER;

  return (
    <SpotCard delay={delay} pulseStamp={pulseStamp} className="p-4 flex flex-col justify-between gap-2 min-w-0">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[12px] font-medium text-[#9AA4B2] truncate">{label}</span>
        {changePct !== null ? (
          <span
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[12px] font-medium tabular-nums whitespace-nowrap shrink-0"
            style={{
              backgroundColor: `${badgeColor}1F`,
              color: badgeColor,
            }}
          >
            {changePct >= 0 ? (
              <TrendingUp className="w-3 h-3" />
            ) : (
              <TrendingDown className="w-3 h-3" />
            )}
            <span>
              {changePct >= 0 ? '+' : ''}
              {changePct}%
            </span>
          </span>
        ) : changeLabel ? (
          <span className="px-1.5 py-0.5 rounded-md text-[12px] font-medium bg-[#1F232C] text-[#9AA4B2] whitespace-nowrap shrink-0 tabular-nums">
            {changeLabel}
          </span>
        ) : null}
      </div>

      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[22px] sm:text-[24px] leading-tight font-semibold text-[#EDEFF3] truncate">
            <AnimatedNumber value={value} formatter={formatter} />
          </div>
          {sublabel && (
            <p className="text-[12px] text-[#9AA4B2] mt-1 truncate tabular-nums">{sublabel}</p>
          )}
        </div>

        <div className="w-20 h-10 shrink-0">
          {hasSpark ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartPoints} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
                <defs>
                  <linearGradient id={safeId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={sparkColor} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={sparkColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke={sparkColor}
                  strokeWidth={1.75}
                  fill={`url(#${safeId})`}
                  dot={false}
                  isAnimationActive
                  animationDuration={800}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-end justify-end">
              <div className="w-full h-px bg-[#2A2F3A]" />
            </div>
          )}
        </div>
      </div>
    </SpotCard>
  );
};

/* --------------------------------------------------------------------------
 * 2. Collection vs Target (Gradient Area + Target + Last Year + Brush + Modes)
 * -------------------------------------------------------------------------- */
export const CollectionAreaChart: React.FC<{
  selectedYear: number;
  monthSummaries: MonthSummary[];
  monthlyDues: MonthlyDue[];
  monthlyFinesByMonth: number[];
  yearlyCollections: Array<{ year: number; principal: number; fine: number; total: number }>;
  pulseStamp?: number;
}> = ({
  selectedYear,
  monthSummaries,
  monthlyDues,
  monthlyFinesByMonth,
  yearlyCollections,
  pulseStamp = 0,
}) => {
  const [mode, setMode] = useState<'month' | 'year' | 'cumulative'>('month');
  const [hidden, setHidden] = useState<Record<string, boolean>>({});

  const toggleSeries = (key: string) =>
    setHidden((prev) => ({ ...prev, [key]: !prev[key] }));

  const prevYearByMonth = useMemo(() => {
    const arr = Array<number>(12).fill(0);
    monthlyDues.forEach((d) => {
      if (d.year === selectedYear - 1 && d.month >= 1 && d.month <= 12) {
        arr[d.month - 1] += Number(d.amount_paid || 0);
      }
    });
    return arr;
  }, [monthlyDues, selectedYear]);

  const data = useMemo(() => {
    if (mode === 'year') {
      return yearlyCollections.map((y, idx) => ({
        name: String(y.year),
        Collected: y.principal,
        Fines: y.fine,
        Target: y.total,
        LastYear: idx > 0 ? yearlyCollections[idx - 1].principal : 0,
        isLatest: idx === yearlyCollections.length - 1,
      }));
    }

    let runningCollected = 0;
    let runningTarget = 0;
    let runningPrev = 0;
    let runningFines = 0;

    let latestIdx = -1;
    monthSummaries.forEach((m, idx) => {
      if (m.collected > 0) latestIdx = idx;
    });

    return monthSummaries.map((m, idx) => {
      const fine = monthlyFinesByMonth[idx] || 0;
      const prev = prevYearByMonth[idx] || 0;
      if (mode === 'cumulative') {
        runningCollected += m.collected;
        runningTarget += m.target;
        runningPrev += prev;
        runningFines += fine;
        return {
          name: m.shortLabel,
          Collected: runningCollected,
          Target: runningTarget,
          LastYear: runningPrev,
          Fines: runningFines,
          isLatest: idx === latestIdx,
        };
      }
      return {
        name: m.shortLabel,
        Collected: m.collected,
        Target: m.target,
        LastYear: prev,
        Fines: fine,
        isLatest: idx === latestIdx,
      };
    });
  }, [mode, monthSummaries, monthlyFinesByMonth, prevYearByMonth, yearlyCollections]);

  const hasData = useMemo(
    () => data.some((d) => d.Collected > 0 || d.Target > 0 || d.LastYear > 0),
    [data]
  );

  const legend = useMemo(
    () => [
      { key: 'Collected', label: mode === 'year' ? 'Principal Dues' : 'Collected', color: COLOR_BLUE },
      ...(mode !== 'year'
        ? [{ key: 'Target', label: 'Target', color: COLOR_BRASS, dashed: true }]
        : []),
      {
        key: 'LastYear',
        label: mode === 'year' ? 'Prior Year' : `${selectedYear - 1} Comparison`,
        color: COLOR_VIOLET,
        dashed: true,
      },
      { key: 'Fines', label: 'Late Fines', color: COLOR_TEAL },
    ],
    [mode, selectedYear]
  );

  const renderLatestDot = (props: any) => {
    const { cx, cy, payload } = props;
    if (!payload?.isLatest || cx === undefined || cy === undefined) return <g key={`empty-${cx}`} />;
    return (
      <g key={`latest-${cx}-${cy}`}>
        <circle cx={cx} cy={cy} r={8} fill={COLOR_TEAL} opacity={0.28} className="adm-dot-ping" />
        <circle cx={cx} cy={cy} r={4} fill={COLOR_TEAL} stroke="#0E1014" strokeWidth={1.5} />
      </g>
    );
  };

  return (
    <ChartFrame
      title={
        mode === 'month'
          ? `Collection vs Target (${selectedYear})`
          : mode === 'cumulative'
          ? `Cumulative Collection (${selectedYear})`
          : 'Yearly Collection Comparison'
      }
      subtitle="Gradient intake, target benchmark, prior-year comparison & zoom brush"
      legend={legend}
      hiddenSeries={hidden}
      onToggleSeries={toggleSeries}
      empty={!hasData}
      delay={0.08}
      pulseStamp={pulseStamp}
      className="lg:col-span-8"
      headerRight={
        <div className="inline-flex p-0.5 rounded-lg bg-[#121419] border border-[#2A2F3A] text-[12px]">
          {(
            [
              { id: 'month', label: 'Month' },
              { id: 'year', label: 'Year' },
              { id: 'cumulative', label: 'Cumulative' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMode(opt.id)}
              className={`min-h-[36px] sm:min-h-[28px] px-2.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === opt.id
                  ? 'bg-[#1F232C] text-[#EDEFF3]'
                  : 'text-[#9AA4B2] hover:text-[#EDEFF3]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      }
    >
      {(isFs) => (
        <div className={`relative w-full overflow-hidden ${isFs ? 'h-[440px]' : 'h-[300px]'}`}>
          {/* Subtle travelling shine across trend area */}
          <div
            aria-hidden="true"
            className="adm-chart-shine pointer-events-none absolute inset-y-4 left-0 w-24 z-10"
            style={{
              background:
                'linear-gradient(90deg, transparent, rgba(91,141,239,0.09), transparent)',
            }}
          />

          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 10, right: 12, left: -6, bottom: 6 }}>
              <defs>
                <linearGradient id="admCollectedAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={COLOR_BLUE} stopOpacity={0.38} />
                  <stop offset="55%" stopColor={COLOR_TEAL} stopOpacity={0.12} />
                  <stop offset="100%" stopColor={COLOR_TEAL} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="name"
                stroke={AXIS_COLOR}
                fontSize={12}
                tickLine={false}
                axisLine={false}
                dy={4}
              />
              <YAxis
                stroke={AXIS_COLOR}
                fontSize={12}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `৳${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
              />
              <Tooltip
                cursor={{ stroke: 'rgba(154,164,178,0.28)', strokeDasharray: '3 3' }}
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0]?.payload as (typeof data)[number];
                  return (
                    <DarkTooltipBox
                      title={mode === 'year' ? `Fiscal Year ${label}` : `${label} ${selectedYear}`}
                      rows={[
                        ...(!hidden.Collected
                          ? [
                              {
                                label: 'Collected',
                                value: formatBDT(row.Collected),
                                color: COLOR_BLUE,
                                bold: true,
                              },
                            ]
                          : []),
                        ...(!hidden.Target && mode !== 'year'
                          ? [
                              {
                                label: 'Target',
                                value: formatBDT(row.Target),
                                color: COLOR_BRASS,
                              },
                            ]
                          : []),
                        ...(!hidden.LastYear
                          ? [
                              {
                                label: mode === 'year' ? 'Prior Year' : `${selectedYear - 1}`,
                                value: formatBDT(row.LastYear),
                                color: COLOR_VIOLET,
                              },
                            ]
                          : []),
                        ...(!hidden.Fines && row.Fines > 0
                          ? [
                              {
                                label: 'Late Fines',
                                value: formatBDT(row.Fines),
                                color: COLOR_TEAL,
                              },
                            ]
                          : []),
                      ]}
                    />
                  );
                }}
              />

              {!hidden.Collected && (
                <Area
                  type="monotone"
                  dataKey="Collected"
                  stroke={COLOR_BLUE}
                  strokeWidth={2.4}
                  fill="url(#admCollectedAreaGrad)"
                  dot={renderLatestDot}
                  activeDot={{ r: 5, fill: COLOR_TEAL, stroke: '#0E1014', strokeWidth: 2 }}
                  animationDuration={850}
                />
              )}

              {!hidden.Target && mode !== 'year' && (
                <Line
                  type="monotone"
                  dataKey="Target"
                  stroke={COLOR_BRASS}
                  strokeWidth={1.8}
                  strokeDasharray="5 4"
                  dot={false}
                  animationDuration={700}
                />
              )}

              {!hidden.LastYear && (
                <Line
                  type="monotone"
                  dataKey="LastYear"
                  stroke={COLOR_VIOLET}
                  strokeWidth={1.6}
                  strokeDasharray="3 4"
                  dot={false}
                  animationDuration={750}
                />
              )}

              {!hidden.Fines && (
                <Line
                  type="monotone"
                  dataKey="Fines"
                  stroke={COLOR_TEAL}
                  strokeWidth={1.6}
                  dot={false}
                  animationDuration={750}
                />
              )}

              {data.length > 2 && (
                <Brush
                  dataKey="name"
                  height={22}
                  stroke="#2A2F3A"
                  fill="#121419"
                  travellerWidth={8}
                  className="text-[11px]"
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartFrame>
  );
};

/* --------------------------------------------------------------------------
 * 3. Interactive Payment Status Donut (click segment to list exact members)
 * -------------------------------------------------------------------------- */
export const PaymentStatusInteractiveDonut: React.FC<{
  effectiveMonthDues: MonthlyDue[];
  selectedMonth: number;
  selectedYear: number;
  collectionRate: number;
  canEditAdmin: boolean;
  onPayMember: (memberId: string) => void;
  pulseStamp?: number;
}> = ({
  effectiveMonthDues,
  selectedMonth,
  selectedYear,
  collectionRate,
  canEditAdmin,
  onPayMember,
  pulseStamp = 0,
}) => {
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<'paid' | 'partial' | 'unpaid' | null>(null);

  const grouped = useMemo(() => {
    const now = new Date();
    const paid: MonthlyDue[] = [];
    const partial: MonthlyDue[] = [];
    const unpaid: MonthlyDue[] = [];
    effectiveMonthDues.forEach((d) => {
      const bd = calculateDueBreakdown(d, d.member?.shares_count, now);
      if (bd.isFullySettled || d.status === 'paid') {
        paid.push(d);
      } else if (d.status === 'partial' || d.amount_paid > 0) {
        partial.push(d);
      } else {
        unpaid.push(d);
      }
    });
    return { paid, partial, unpaid };
  }, [effectiveMonthDues]);

  const allSlices = useMemo(
    () => [
      { key: 'paid' as const, name: 'Paid', value: grouped.paid.length, color: COLOR_SUCCESS },
      { key: 'partial' as const, name: 'Partial', value: grouped.partial.length, color: COLOR_WARNING },
      { key: 'unpaid' as const, name: 'Unpaid', value: grouped.unpaid.length, color: COLOR_DANGER },
    ],
    [grouped]
  );

  const visibleSlices = useMemo(
    () => allSlices.filter((s) => !hidden[s.key] && s.value > 0),
    [allSlices, hidden]
  );
  const totalCount = effectiveMonthDues.length;
  const activeMembersList = selectedStatus ? grouped[selectedStatus] : [];

  return (
    <ChartFrame
      title="Payment Status"
      subtitle={`${getMonthName(selectedMonth)} ${selectedYear} · Click a segment to view members`}
      legend={allSlices.map((s) => ({
        key: s.key,
        label: `${s.name} (${s.value})`,
        color: s.color,
      }))}
      hiddenSeries={hidden}
      onToggleSeries={(key) => setHidden((prev) => ({ ...prev, [key]: !prev[key] }))}
      empty={totalCount === 0}
      delay={0.14}
      pulseStamp={pulseStamp}
      className="lg:col-span-4"
    >
      {(isFs) => (
        <div className="flex flex-col gap-3">
          <div className={`relative w-full ${isFs ? 'h-[300px]' : 'h-[210px]'}`}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={visibleSlices}
                  cx="50%"
                  cy="50%"
                  innerRadius={isFs ? 76 : 56}
                  outerRadius={isFs ? 110 : 80}
                  paddingAngle={3}
                  dataKey="value"
                  stroke="none"
                  onClick={(entry) => {
                    const k = entry?.key as 'paid' | 'partial' | 'unpaid' | undefined;
                    if (!k) return;
                    setSelectedStatus((prev) => (prev === k ? null : k));
                  }}
                  onMouseLeave={() => setHoveredKey(null)}
                >
                  {visibleSlices.map((slice) => {
                    const isLifted = hoveredKey === slice.key || selectedStatus === slice.key;
                    return (
                      <Cell
                        key={slice.key}
                        fill={slice.color}
                        onMouseEnter={() => setHoveredKey(slice.key)}
                        style={{
                          cursor: 'pointer',
                          transform: isLifted ? 'scale(1.045)' : 'scale(1)',
                          transformOrigin: '50% 50%',
                          transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1), opacity 160ms ease',
                          opacity:
                            hoveredKey && hoveredKey !== slice.key ? 0.48 : 1,
                        }}
                      />
                    );
                  })}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0]?.payload as (typeof allSlices)[number];
                    const pct = totalCount > 0 ? Math.round((item.value / totalCount) * 100) : 0;
                    return (
                      <DarkTooltipBox
                        title={item.name}
                        rows={[
                          {
                            label: 'Members',
                            value: `${item.value} (${pct}%)`,
                            color: item.color,
                            bold: true,
                          },
                        ]}
                      />
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-[24px] font-semibold text-[#EDEFF3] tabular-nums leading-none">
                {selectedStatus ? grouped[selectedStatus].length : `${collectionRate}%`}
              </span>
              <span className="text-[12px] text-[#9AA4B2] mt-1 capitalize">
                {selectedStatus || 'Collected'}
              </span>
            </div>
          </div>

          {/* Drill-down member list when a segment is clicked */}
          {selectedStatus ? (
            <div className="rounded-xl bg-[#121419] border border-[#2A2F3A] overflow-hidden">
              <div className="px-3 py-2 border-b border-[#2A2F3A] flex items-center justify-between text-[12px]">
                <span className="font-medium text-[#EDEFF3] capitalize">
                  {selectedStatus} members ({activeMembersList.length})
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedStatus(null)}
                  className="text-[#9AA4B2] hover:text-[#EDEFF3] inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>
              <div className="max-h-44 overflow-y-auto divide-y divide-[#2A2F3A]">
                {activeMembersList.map((due) => (
                  <div
                    key={due.id}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-[12px] hover:bg-[#1F232C]/60"
                  >
                    <Link
                      to={`/admin/members/${due.member_id}`}
                      className="flex items-center gap-2 min-w-0 flex-1"
                    >
                      <MemberAvatar
                        name={due.member?.full_name}
                        memberCode={due.member?.member_code}
                        src={due.member?.profile_image_url}
                        size="xs"
                      />
                      <span className="truncate font-medium text-[#EDEFF3] hover:text-[#5B8DEF]">
                        {due.member?.full_name}
                      </span>
                    </Link>
                    {selectedStatus !== 'paid' && canEditAdmin ? (
                      <button
                        type="button"
                        onClick={() => onPayMember(due.member_id)}
                        className="px-2 py-1 rounded-md bg-[#5B8DEF]/15 text-[#5B8DEF] hover:bg-[#5B8DEF]/25 text-[12px] font-medium cursor-pointer shrink-0"
                      >
                        + Pay
                      </button>
                    ) : (
                      <span className="text-[#9AA4B2] tabular-nums shrink-0">
                        {formatBDT(due.amount_paid || due.amount_due)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-[12px] text-[#9AA4B2] text-center">
              Click Paid, Partial, or Unpaid on the ring to inspect members.
            </p>
          )}
        </div>
      )}
    </ChartFrame>
  );
};

/* --------------------------------------------------------------------------
 * 4. Fund Flow Waterfall (existing app calculations -> Available Fund)
 * -------------------------------------------------------------------------- */
export const FundFlowWaterfallChart: React.FC<{
  principalCollected: number;
  fineCollected: number;
  admissionFees: number;
  bankInterest: number;
  projectNetPL: number;
  clubExpenses: number;
  bankCharges: number;
  activeProjectsCapital: number;
  availableFund: number;
  pulseStamp?: number;
}> = ({
  principalCollected,
  fineCollected,
  admissionFees,
  bankInterest,
  projectNetPL,
  clubExpenses,
  bankCharges,
  activeProjectsCapital,
  availableFund,
  pulseStamp = 0,
}) => {
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const toggleSeries = (k: string) => setHidden((prev) => ({ ...prev, [k]: !prev[k] }));

  const waterfallRows = useMemo(() => {
    const steps: Array<{
      name: string;
      delta: number;
      kind: 'inflow' | 'outflow' | 'total';
    }> = [
      { name: 'Collections', delta: principalCollected, kind: 'inflow' },
      { name: 'Fines', delta: fineCollected, kind: 'inflow' },
      ...(admissionFees > 0
        ? [{ name: 'Entry Fees', delta: admissionFees, kind: 'inflow' as const }]
        : []),
      { name: 'Interest', delta: bankInterest, kind: 'inflow' },
      {
        name: 'Project P&L',
        delta: projectNetPL,
        kind: projectNetPL >= 0 ? 'inflow' : 'outflow',
      },
      { name: 'Expenses', delta: -Math.abs(clubExpenses), kind: 'outflow' },
      { name: 'Bank Fees', delta: -Math.abs(bankCharges), kind: 'outflow' },
      { name: 'Active Cap.', delta: -Math.abs(activeProjectsCapital), kind: 'outflow' },
    ];

    let running = 0;
    const rows = steps.map((step) => {
      const start = running;
      running += step.delta;
      const base = Math.min(start, running);
      const height = Math.abs(step.delta);
      return {
        name: step.name,
        base: Math.max(0, base),
        value: height,
        delta: step.delta,
        running,
        kind: step.kind,
        color:
          step.kind === 'inflow' ? COLOR_TEAL : COLOR_DANGER,
      };
    });

    rows.push({
      name: 'Available',
      base: 0,
      value: Math.max(0, availableFund),
      delta: availableFund,
      running: availableFund,
      kind: 'total',
      color: COLOR_BLUE,
    });

    return rows;
  }, [
    principalCollected,
    fineCollected,
    admissionFees,
    bankInterest,
    projectNetPL,
    clubExpenses,
    bankCharges,
    activeProjectsCapital,
    availableFund,
  ]);

  const filteredRows = useMemo(
    () =>
      waterfallRows.filter((r) => {
        if (hidden.inflow && r.kind === 'inflow') return false;
        if (hidden.outflow && r.kind === 'outflow') return false;
        if (hidden.total && r.kind === 'total') return false;
        return true;
      }),
    [waterfallRows, hidden]
  );

  const hasData =
    principalCollected > 0 ||
    fineCollected > 0 ||
    bankInterest > 0 ||
    clubExpenses > 0 ||
    availableFund !== 0;

  return (
    <ChartFrame
      title="Fund Flow Waterfall"
      subtitle="From collections, fines, interest & project P&L to Available Fund"
      legend={[
        { key: 'inflow', label: 'Inflows', color: COLOR_TEAL },
        { key: 'outflow', label: 'Outflows / Capital', color: COLOR_DANGER },
        { key: 'total', label: 'Available Fund', color: COLOR_BLUE },
      ]}
      hiddenSeries={hidden}
      onToggleSeries={toggleSeries}
      empty={!hasData}
      delay={0.18}
      pulseStamp={pulseStamp}
      className="lg:col-span-7"
    >
      {(isFs) => (
        <div className={`w-full ${isFs ? 'h-[420px]' : 'h-[280px]'}`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={filteredRows} margin={{ top: 12, right: 8, left: -4, bottom: 8 }}>
              <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="name"
                stroke={AXIS_COLOR}
                fontSize={12}
                tickLine={false}
                axisLine={false}
                interval={0}
                angle={isFs ? 0 : -20}
                textAnchor={isFs ? 'middle' : 'end'}
                height={isFs ? 36 : 52}
              />
              <YAxis
                stroke={AXIS_COLOR}
                fontSize={12}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `৳${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
              />
              <ReferenceLine y={0} stroke="#2A2F3A" />
              <Tooltip
                cursor={{ fill: 'rgba(154,164,178,0.06)' }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0]?.payload as (typeof waterfallRows)[number];
                  return (
                    <DarkTooltipBox
                      title={row.name}
                      rows={[
                        {
                          label: row.kind === 'total' ? 'Final Balance' : 'Change',
                          value:
                            row.kind === 'total'
                              ? formatBDT(row.delta)
                              : `${row.delta >= 0 ? '+' : '-'}${formatBDT(Math.abs(row.delta))}`,
                          color: row.color,
                          bold: true,
                        },
                        {
                          label: 'Running Pool',
                          value: formatBDT(row.running),
                        },
                      ]}
                    />
                  );
                }}
              />
              <Bar dataKey="base" stackId="wf" fill="transparent" isAnimationActive={false} />
              <Bar dataKey="value" stackId="wf" radius={[4, 4, 0, 0]} maxBarSize={42} animationDuration={750}>
                {filteredRows.map((row) => (
                  <Cell key={row.name} fill={row.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartFrame>
  );
};

/* --------------------------------------------------------------------------
 * 5. Payment Channels Donut (amount & percentage, lift on hover, legend hide)
 * -------------------------------------------------------------------------- */
const CHANNEL_COLORS: Record<string, string> = {
  bKash: COLOR_DANGER,
  Nagad: COLOR_WARNING,
  Rocket: COLOR_VIOLET,
  'Bank Transfer': COLOR_BLUE,
  Cash: COLOR_TEAL,
};

export const PaymentChannelsDonut: React.FC<{
  monthlyDues: MonthlyDue[];
  selectedMonth: number;
  selectedYear: number;
  pulseStamp?: number;
}> = ({ monthlyDues, selectedMonth, selectedYear, pulseStamp = 0 }) => {
  const [scope, setScope] = useState<'all' | 'year' | 'month'>('all');
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [hoveredName, setHoveredName] = useState<string | null>(null);

  const channels = useMemo(() => {
    const map = new Map<string, { name: string; value: number; count: number; color: string }>();
    monthlyDues.forEach((d) => {
      if (scope === 'year' && d.year !== selectedYear) return;
      if (scope === 'month' && (d.year !== selectedYear || d.month !== selectedMonth)) return;
      const paid = Number(d.amount_paid || 0) + Number(d.fine_paid || 0);
      if (paid <= 0) return;
      const method = normalizePaymentMethod(resolvePaymentMethod(d));
      const cur = map.get(method) || {
        name: method,
        value: 0,
        count: 0,
        color: CHANNEL_COLORS[method] || COLOR_BLUE,
      };
      cur.value += paid;
      cur.count += 1;
      map.set(method, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.value - a.value);
  }, [monthlyDues, scope, selectedMonth, selectedYear]);

  const visibleChannels = useMemo(
    () => channels.filter((c) => !hidden[c.name]),
    [channels, hidden]
  );
  const total = useMemo(
    () => visibleChannels.reduce((s, c) => s + c.value, 0),
    [visibleChannels]
  );

  return (
    <ChartFrame
      title="Payment Channels"
      subtitle="Distribution by method with amount and share"
      legend={channels.map((c) => ({ key: c.name, label: c.name, color: c.color }))}
      hiddenSeries={hidden}
      onToggleSeries={(k) => setHidden((prev) => ({ ...prev, [k]: !prev[k] }))}
      empty={channels.length === 0}
      delay={0.22}
      pulseStamp={pulseStamp}
      className="lg:col-span-5"
      headerRight={
        <div className="inline-flex p-0.5 rounded-lg bg-[#121419] border border-[#2A2F3A] text-[12px]">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'year', label: `${selectedYear}` },
              { id: 'month', label: getMonthName(selectedMonth).slice(0, 3) },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setScope(opt.id)}
              className={`min-h-[36px] sm:min-h-[28px] px-2.5 rounded-md font-medium transition-colors cursor-pointer ${
                scope === opt.id ? 'bg-[#1F232C] text-[#EDEFF3]' : 'text-[#9AA4B2] hover:text-[#EDEFF3]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      }
    >
      {(isFs) => (
        <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-4">
          <div className={`sm:col-span-5 relative w-full ${isFs ? 'h-[300px]' : 'h-[200px]'}`}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={visibleChannels}
                  cx="50%"
                  cy="50%"
                  innerRadius={isFs ? 72 : 52}
                  outerRadius={isFs ? 104 : 74}
                  paddingAngle={3}
                  dataKey="value"
                  stroke="none"
                  onMouseLeave={() => setHoveredName(null)}
                >
                  {visibleChannels.map((c) => {
                    const lifted = hoveredName === c.name;
                    return (
                      <Cell
                        key={c.name}
                        fill={c.color}
                        onMouseEnter={() => setHoveredName(c.name)}
                        style={{
                          cursor: 'pointer',
                          transform: lifted ? 'scale(1.05)' : 'scale(1)',
                          transformOrigin: '50% 50%',
                          transition: 'transform 180ms cubic-bezier(0.16,1,0.3,1), opacity 160ms ease',
                          opacity: hoveredName && !lifted ? 0.48 : 1,
                        }}
                      />
                    );
                  })}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0]?.payload as (typeof channels)[number];
                    const pct = total > 0 ? ((item.value / total) * 100).toFixed(1) : '0';
                    return (
                      <DarkTooltipBox
                        title={item.name}
                        rows={[
                          {
                            label: 'Volume',
                            value: `${formatBDT(item.value)} (${pct}%)`,
                            color: item.color,
                            bold: true,
                          },
                          { label: 'Entries', value: String(item.count) },
                        ]}
                      />
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-2 text-center">
              <span className="text-[15px] font-semibold text-[#EDEFF3] tabular-nums">
                {formatBDT(total)}
              </span>
              <span className="text-[12px] text-[#9AA4B2]">Total</span>
            </div>
          </div>

          <div className="sm:col-span-7 divide-y divide-[#2A2F3A] text-[13px]">
            {visibleChannels.map((c) => {
              const pct = total > 0 ? ((c.value / total) * 100).toFixed(1) : '0.0';
              return (
                <div
                  key={c.name}
                  onMouseEnter={() => setHoveredName(c.name)}
                  onMouseLeave={() => setHoveredName(null)}
                  className="py-2.5 flex items-center justify-between gap-2 cursor-default"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                      style={{ backgroundColor: c.color }}
                    />
                    <span className="truncate font-medium text-[#EDEFF3]">{c.name}</span>
                    <span className="text-[12px] text-[#9AA4B2] tabular-nums">({c.count})</span>
                  </span>
                  <span className="tabular-nums font-medium text-[#EDEFF3] shrink-0">
                    {formatBDT(c.value)}{' '}
                    <span className="text-[12px] text-[#9AA4B2]">({pct}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </ChartFrame>
  );
};

/* --------------------------------------------------------------------------
 * 6. Ranked Top Paid & Top Due Bars with Member Photos
 * -------------------------------------------------------------------------- */
export const RankedMemberBars: React.FC<{
  topPaid: Array<{ member: Member; amount: number; subtitle: string }>;
  topDue: Array<{ member: Member; amount: number; subtitle: string }>;
  delay?: number;
  pulseStamp?: number;
}> = ({ topPaid, topDue, delay = 0.24, pulseStamp = 0 }) => {
  const [tab, setTab] = useState<'paid' | 'due'>('paid');
  const rows = tab === 'paid' ? topPaid : topDue;
  const maxVal = Math.max(1, ...rows.map((r) => r.amount));
  const barColor = tab === 'paid' ? COLOR_TEAL : COLOR_DANGER;

  return (
    <ChartFrame
      title={tab === 'paid' ? 'Top Paid Members' : 'Top Due Members'}
      subtitle="Animated rankings with verified member photos"
      empty={rows.length === 0}
      delay={delay}
      pulseStamp={pulseStamp}
      className="lg:col-span-7"
      headerRight={
        <div className="inline-flex p-0.5 rounded-lg bg-[#121419] border border-[#2A2F3A] text-[12px]">
          <button
            type="button"
            onClick={() => setTab('paid')}
            className={`min-h-[36px] sm:min-h-[28px] px-3 rounded-md font-medium cursor-pointer transition-colors ${
              tab === 'paid' ? 'bg-[#1F232C] text-[#3DD6C6]' : 'text-[#9AA4B2] hover:text-[#EDEFF3]'
            }`}
          >
            Top Paid
          </button>
          <button
            type="button"
            onClick={() => setTab('due')}
            className={`min-h-[36px] sm:min-h-[28px] px-3 rounded-md font-medium cursor-pointer transition-colors ${
              tab === 'due' ? 'bg-[#1F232C] text-[#F06A6A]' : 'text-[#9AA4B2] hover:text-[#EDEFF3]'
            }`}
          >
            Top Due
          </button>
        </div>
      }
    >
      {(isFs) => (
        <div className={`space-y-3 ${isFs ? 'max-h-[480px]' : 'max-h-[340px]'} overflow-y-auto pr-1`}>
          {rows.slice(0, isFs ? 20 : 7).map((row, idx) => {
            const pct = Math.max(4, Math.round((row.amount / maxVal) * 100));
            return (
              <Link
                key={row.member.id}
                to={`/admin/members/${row.member.id}`}
                className="group block rounded-xl p-2 hover:bg-[#1F232C]/70 transition-colors"
              >
                <div className="flex items-center justify-between gap-3 mb-1.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 text-[12px] font-semibold text-[#9AA4B2] tabular-nums shrink-0">
                      {idx + 1}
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
                        {row.member.member_code} · {row.subtitle}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 tabular-nums">
                    <span
                      className="text-[13px] font-semibold"
                      style={{ color: barColor }}
                    >
                      {formatBDT(row.amount)}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#9AA4B2] opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </div>

                <div className="h-1.5 w-full rounded-full bg-[#121419] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{
                      duration: 0.65,
                      delay: idx * 0.04,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: barColor }}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </ChartFrame>
  );
};

/* --------------------------------------------------------------------------
 * 7. Real Live Activity Feed (Realtime events + notifications + recent payments)
 * -------------------------------------------------------------------------- */
export const LiveActivityFeed: React.FC<{
  liveEvents: LiveActivityEvent[];
  adminNotifications: ClubNotification[];
  recentPayments: MonthlyDue[];
  members: Member[];
  delay?: number;
}> = ({ liveEvents, adminNotifications, recentPayments, members, delay = 0.28 }) => {
  const combined = useMemo(() => {
    const memberById = new Map<string, Member>();
    members.forEach((m) => memberById.set(m.id, m));

    const items: Array<{
      id: string;
      title: string;
      detail: string;
      memberId?: string | null;
      memberName?: string | null;
      memberCode?: string | null;
      memberPhoto?: string | null;
      createdAt: string;
      isRealtime?: boolean;
    }> = [];

    liveEvents.forEach((e) => {
      items.push({
        id: e.id,
        title: e.title,
        detail: e.detail,
        memberId: e.memberId,
        memberName: e.memberName,
        memberCode: e.memberCode,
        memberPhoto: e.memberPhoto,
        createdAt: e.createdAt,
        isRealtime: true,
      });
    });

    recentPayments.slice(0, 8).forEach((d) => {
      const m = d.member || memberById.get(d.member_id);
      items.push({
        id: `pay-${d.id}`,
        title: 'Payment recorded',
        detail: `${getMonthName(d.month).slice(0, 3)} ${d.year} · ${formatBDT(
          Number(d.amount_paid || 0) + Number(d.fine_paid || 0)
        )}`,
        memberId: d.member_id,
        memberName: m?.full_name || 'Member',
        memberCode: m?.member_code,
        memberPhoto: m?.profile_image_url,
        createdAt: d.paid_at || d.updated_at || d.created_at || '',
      });
    });

    adminNotifications.slice(0, 8).forEach((n) => {
      const m = n.member_id ? memberById.get(n.member_id) : undefined;
      items.push({
        id: `notif-${n.id}`,
        title: n.title,
        detail: n.message,
        memberId: n.member_id,
        memberName: n.member_name || m?.full_name,
        memberCode: n.member_code || m?.member_code,
        memberPhoto: m?.profile_image_url,
        createdAt: n.created_at,
      });
    });

    return items
      .filter((i) => Boolean(i.createdAt))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 12);
  }, [liveEvents, adminNotifications, recentPayments, members]);

  const formatRel = (iso: string) => {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return formatDate(iso);
  };

  return (
    <SpotCard delay={delay} className="lg:col-span-5 flex flex-col p-4 sm:p-5 min-w-0">
      <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#2A2F3A]">
        <div className="flex items-center gap-2 min-w-0">
          <Activity className="w-4 h-4 text-[#3DD6C6] shrink-0" />
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-[#EDEFF3] truncate">Live Activity</h3>
            <p className="text-[12px] text-[#9AA4B2] truncate">
              Verified updates from payments &amp; admin logs
            </p>
          </div>
        </div>
        <Link
          to="/admin/audit-logs"
          className="text-[12px] font-medium text-[#5B8DEF] hover:underline whitespace-nowrap shrink-0"
        >
          Logs →
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto max-h-[340px] divide-y divide-[#2A2F3A] mt-2">
        {combined.length === 0 ? (
          <div className="py-12 text-center text-[13px] text-[#9AA4B2]">
            <CreditCard className="w-6 h-6 mx-auto mb-2 opacity-50" />
            No activity recorded yet.
          </div>
        ) : (
          combined.map((item) => (
            <div key={item.id} className="py-3 flex items-start gap-3">
              <MemberAvatar
                name={item.memberName || item.title}
                memberCode={item.memberCode}
                src={item.memberPhoto}
                size="sm"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-[#EDEFF3] truncate">
                    {item.title}
                    {item.isRealtime && (
                      <span className="ml-1.5 text-[11px] font-medium text-[#3DD6C6]">Live</span>
                    )}
                  </span>
                  <span className="text-[12px] text-[#9AA4B2] tabular-nums whitespace-nowrap shrink-0">
                    {formatRel(item.createdAt)}
                  </span>
                </div>
                <p className="text-[12px] text-[#9AA4B2] truncate mt-0.5">
                  {item.memberName ? `${item.memberName} · ` : ''}
                  {item.detail}
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </SpotCard>
  );
};
