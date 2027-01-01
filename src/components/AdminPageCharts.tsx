import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  ComposedChart,
  AreaChart,
  Area,
  Line,
  Brush,
  ReferenceLine,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
} from 'recharts';
import {
  BankDeposit,
  ClubAnnouncement,
  ClubExpense,
  ClubProject,
  Member,
  MonthSummary,
  MonthlyDue,
} from '../types';
import { formatBDT, getMonthName } from '../utils/formatters';
import {
  calculateDueBreakdown,
  computeMemberFinancialSummary,
  DateGatedMemberEquityResult,
} from '../utils/fineCalculator';
import { resolvePaymentMethod } from '../utils/receiptGenerator';
import { getProjectNetProfitLoss, PROJECT_CATEGORY_META } from '../utils/projectAccounting';
import { ChartFrame } from './admin/analytics/AnalyticsPrimitives';

const GRID_STROKE = 'rgba(154, 164, 178, 0.14)';
const AXIS_COLOR = '#9AA4B2';
const COLOR_BLUE = '#5B8DEF';
const COLOR_TEAL = '#3DD6C6';
const COLOR_VIOLET = '#9B8CFF';
const COLOR_BRASS = '#D6AC62';
const COLOR_SUCCESS = '#3FB984';
const COLOR_WARNING = '#E5A84B';
const COLOR_DANGER = '#F06A6A';

interface DonutDatum {
  key?: string;
  name: string;
  value: number;
  color: string;
}

const DarkChartTooltip: React.FC<{
  active?: boolean;
  label?: string;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  currency?: boolean;
}> = ({ active, label, payload, currency = true }) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-[#2A2F3A] bg-[#121419] px-3.5 py-2.5 text-[12px] text-[#EDEFF3] min-w-[170px]">
      {label && (
        <p className="font-semibold text-[#EDEFF3] pb-1.5 mb-1.5 border-b border-[#2A2F3A]">
          {label}
        </p>
      )}
      <div className="space-y-1 tabular-nums">
        {payload.map((entry, idx) => (
          <div key={`${entry.name}-${idx}`} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[#9AA4B2]">
              <span
                className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                style={{ backgroundColor: entry.color || COLOR_TEAL }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-semibold text-[#EDEFF3]">
              {currency
                ? formatBDT(Number(entry.value || 0))
                : Number(entry.value || 0).toLocaleString('en-US')}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

const InteractiveDonutCard: React.FC<{
  title: string;
  subtitle: string;
  centerLabel: string;
  centerValue: string;
  data: DonutDatum[];
  currency?: boolean;
  delay?: number;
  pulseStamp?: number;
  onSliceClick?: (datum: DonutDatum) => void;
}> = ({
  title,
  subtitle,
  centerLabel,
  centerValue,
  data,
  currency = true,
  delay = 0.08,
  pulseStamp = 0,
  onSliceClick,
}) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [hidden, setHidden] = useState<Record<string, boolean>>({});

  const normalized = useMemo(
    () =>
      data
        .filter((d) => d.value > 0)
        .map((d) => ({ ...d, key: d.key || d.name })),
    [data]
  );

  const visibleData = useMemo(
    () => normalized.filter((d) => !hidden[d.key]),
    [normalized, hidden]
  );

  const totalVisible = useMemo(
    () => visibleData.reduce((s, d) => s + d.value, 0),
    [visibleData]
  );

  const activeSlice =
    hoveredKey !== null ? visibleData.find((d) => d.key === hoveredKey) || null : null;

  return (
    <ChartFrame
      title={title}
      subtitle={subtitle}
      legend={normalized.map((d) => ({ key: d.key, label: d.name, color: d.color }))}
      hiddenSeries={hidden}
      onToggleSeries={(k) => setHidden((prev) => ({ ...prev, [k]: !prev[k] }))}
      empty={normalized.length === 0}
      delay={delay}
      pulseStamp={pulseStamp}
    >
      {(isFs) => (
        <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-4">
          <div className={`sm:col-span-5 relative w-full ${isFs ? 'h-[320px]' : 'h-[200px]'}`}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={visibleData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={isFs ? 78 : 50}
                  outerRadius={isFs ? 114 : 74}
                  paddingAngle={3}
                  stroke="none"
                  onMouseLeave={() => setHoveredKey(null)}
                  onClick={(entry) => {
                    if (onSliceClick && entry?.payload) {
                      onSliceClick(entry.payload as DonutDatum);
                    }
                  }}
                >
                  {visibleData.map((entry) => {
                    const lifted = hoveredKey === entry.key;
                    return (
                      <Cell
                        key={entry.key}
                        fill={entry.color}
                        onMouseEnter={() => setHoveredKey(entry.key)}
                        style={{
                          cursor: onSliceClick ? 'pointer' : 'default',
                          transform: lifted ? 'scale(1.05)' : 'scale(1)',
                          transformOrigin: '50% 50%',
                          transition:
                            'transform 180ms cubic-bezier(0.16, 1, 0.3, 1), opacity 160ms ease',
                          opacity: hoveredKey && !lifted ? 0.45 : 1,
                        }}
                      />
                    );
                  })}
                </Pie>
                <RechartsTooltip content={<DarkChartTooltip currency={currency} />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
              <span className="text-[12px] text-[#9AA4B2] truncate max-w-[96px]">
                {activeSlice ? activeSlice.name : centerLabel}
              </span>
              <span className="text-[14px] font-semibold text-[#EDEFF3] tabular-nums">
                {activeSlice
                  ? currency
                    ? formatBDT(activeSlice.value)
                    : activeSlice.value.toLocaleString('en-US')
                  : centerValue}
              </span>
            </div>
          </div>

          <div className="sm:col-span-7 divide-y divide-[#2A2F3A] text-[13px] min-w-0">
            {visibleData.map((item) => {
              const pct = totalVisible > 0 ? Math.round((item.value / totalVisible) * 100) : 0;
              return (
                <div
                  key={item.key}
                  onMouseEnter={() => setHoveredKey(item.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  onClick={() => onSliceClick?.(item)}
                  className={`py-2.5 flex items-center justify-between gap-2 ${
                    onSliceClick ? 'cursor-pointer hover:bg-[#1F232C]/60 px-2 rounded-lg' : 'cursor-default'
                  }`}
                >
                  <span className="flex items-center gap-2 text-[#EDEFF3] truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate font-medium">{item.name}</span>
                  </span>
                  <span className="font-medium text-[#EDEFF3] tabular-nums shrink-0">
                    {currency
                      ? formatBDT(item.value)
                      : item.value.toLocaleString('en-US')}{' '}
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

// 1. AdminMembers Charts
export const MemberDirectoryCharts: React.FC<{
  members: Member[];
  monthlyDues: MonthlyDue[];
  pulseStamp?: number;
}> = ({ members, monthlyDues, pulseStamp = 0 }) => {
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const toggleSeries = (k: string) => setHidden((prev) => ({ ...prev, [k]: !prev[k] }));

  const { tierDonut, topMembersBar } = useMemo(() => {
    const active = members.filter((m) => m.status === 'active');
    const oneShare = active.filter((m) => (m.shares_count || 1) === 1).length;
    const twoShare = active.filter((m) => (m.shares_count || 1) === 2).length;
    const threePlus = active.filter((m) => (m.shares_count || 1) >= 3).length;
    const inactive = members.filter((m) => m.status === 'inactive').length;

    const donut: DonutDatum[] = [
      { name: '1 Share', value: oneShare, color: COLOR_BLUE },
      { name: '2 Shares', value: twoShare, color: COLOR_TEAL },
      { name: '3+ Shares', value: threePlus, color: COLOR_BRASS },
      { name: 'Inactive', value: inactive, color: '#5A6272' },
    ];

    const now = new Date();
    const bars = active
      .map((m) => {
        const mDues = monthlyDues.filter((d) => d.member_id === m.id);
        const s = computeMemberFinancialSummary(m, mDues, now);
        return {
          code: m.member_code,
          Paid: s.totalPaid,
          Due: s.totalOutstanding,
        };
      })
      .sort((a, b) => b.Paid - a.Paid);

    return { tierDonut: donut, topMembersBar: bars };
  }, [members, monthlyDues]);

  return (
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <div className="xl:col-span-5 min-w-0">
        <InteractiveDonutCard
          title="Shareholder Tier Distribution"
          subtitle="Active members grouped by share weight & status"
          centerLabel="Members"
          centerValue={String(members.length)}
          data={tierDonut}
          currency={false}
          delay={0.08}
          pulseStamp={pulseStamp}
        />
      </div>

      <div className="xl:col-span-7 min-w-0">
        <ChartFrame
          title="Member Principal Paid vs Pending Balance"
          subtitle="Contributors compared against cumulative outstanding dues"
          legend={[
            { key: 'Paid', label: 'Principal Paid', color: COLOR_TEAL },
            { key: 'Due', label: 'Pending Due', color: COLOR_DANGER },
          ]}
          hiddenSeries={hidden}
          onToggleSeries={toggleSeries}
          empty={topMembersBar.length === 0}
          delay={0.14}
          pulseStamp={pulseStamp}
        >
          {(isFs) => (
            <div className={`w-full ${isFs ? 'h-[420px]' : 'h-[230px]'}`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={isFs ? topMembersBar : topMembersBar.slice(0, 12)}
                  margin={{ top: 8, right: 8, left: -8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                  <XAxis dataKey="code" tick={{ fontSize: 12, fill: AXIS_COLOR }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 12, fill: AXIS_COLOR }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `৳${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                  />
                  <RechartsTooltip content={<DarkChartTooltip />} cursor={{ fill: 'rgba(154,164,178,0.06)' }} />
                  {!hidden.Paid && (
                    <Bar dataKey="Paid" fill={COLOR_TEAL} radius={[4, 4, 0, 0]} maxBarSize={26} animationDuration={750} />
                  )}
                  {!hidden.Due && (
                    <Bar dataKey="Due" fill={COLOR_DANGER} radius={[4, 4, 0, 0]} maxBarSize={26} animationDuration={750} />
                  )}
                  {topMembersBar.length > 6 && (
                    <Brush dataKey="code" height={20} stroke="#2A2F3A" fill="#121419" travellerWidth={8} />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartFrame>
      </div>
    </section>
  );
};

// 2. AdminMemberProfile Join-Date Equity Donut
export const MemberProfileEquityDonut: React.FC<{
  equity: DateGatedMemberEquityResult;
}> = ({ equity }) => {
  const data: DonutDatum[] = [
    { name: 'Principal Deposited', value: Math.max(0, equity.myPrincipalEquity), color: COLOR_BLUE },
    { name: 'Post-Join Fine Pool', value: Math.max(0, equity.myFinePoolDividend), color: COLOR_TEAL },
    { name: 'Entry Fee Dividend', value: Math.max(0, equity.myAdmissionFeeDividend), color: COLOR_BRASS },
    {
      name: 'Interest & Project Gain',
      value: Math.max(0, equity.myInterestDividend + equity.myProjectPLShare),
      color: COLOR_SUCCESS,
    },
  ].filter((d) => d.value > 0);

  if (data.length === 0) {
    data.push({ name: 'Principal Deposited', value: Math.max(1, equity.myPrincipalEquity), color: COLOR_BLUE });
  }

  return (
    <InteractiveDonutCard
      title="Cohort-Gated Equity Mix"
      subtitle={`Eligible since ${equity.memberJoinDate}${equity.myExpenseAndFeeShare > 0 ? ` · Exp. −${formatBDT(equity.myExpenseAndFeeShare)}` : ''}`}
      centerLabel="Net Equity"
      centerValue={formatBDT(equity.myTotalEquityBalance)}
      data={data}
      currency
    />
  );
};

// 3. AdminPayments Charts
export const MonthlyDuesCharts: React.FC<{
  selectedMonth: number;
  selectedYear: number;
  dues: MonthlyDue[];
  pulseStamp?: number;
  onSelectStatus?: (status: 'paid' | 'partial' | 'unpaid') => void;
}> = ({ selectedMonth, selectedYear, dues, pulseStamp = 0, onSelectStatus }) => {
  const { statusDonut, channelDonut, totalChannelCollected } = useMemo(() => {
    let paid = 0;
    let partial = 0;
    let unpaid = 0;
    const methodTotals = new Map<string, number>();

    dues.forEach((d) => {
      if (d.status === 'paid') paid += 1;
      else if (d.status === 'partial') partial += 1;
      else unpaid += 1;

      const amt = Number(d.amount_paid || 0) + Number(d.fine_paid || 0);
      if (amt > 0) {
        const method = resolvePaymentMethod(d);
        methodTotals.set(method, (methodTotals.get(method) || 0) + amt);
      }
    });

    const donut: DonutDatum[] = [
      { key: 'paid', name: 'Settled (Paid)', value: paid, color: COLOR_SUCCESS },
      { key: 'partial', name: 'Partial', value: partial, color: COLOR_WARNING },
      { key: 'unpaid', name: 'Unpaid', value: unpaid, color: COLOR_DANGER },
    ];

    const palette = [COLOR_BLUE, COLOR_TEAL, COLOR_VIOLET, COLOR_BRASS, COLOR_SUCCESS];
    const channels: DonutDatum[] = Array.from(methodTotals.entries())
      .map(([name, value], idx) => ({
        key: name,
        name,
        value,
        color: palette[idx % palette.length],
      }))
      .sort((a, b) => b.value - a.value);

    const total = channels.reduce((s, c) => s + c.value, 0);

    return { statusDonut: donut, channelDonut: channels, totalChannelCollected: total };
  }, [dues]);

  return (
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <div className="xl:col-span-6 min-w-0">
        <InteractiveDonutCard
          title={`${getMonthName(selectedMonth)} ${selectedYear} Status Split`}
          subtitle={
            onSelectStatus
              ? 'Click a segment to filter the dues table below'
              : 'Member settlement ratio for selected cycle'
          }
          centerLabel="Members"
          centerValue={String(dues.length)}
          data={statusDonut}
          currency={false}
          delay={0.08}
          pulseStamp={pulseStamp}
          onSliceClick={
            onSelectStatus
              ? (datum) => {
                  const k = datum.key as 'paid' | 'partial' | 'unpaid' | undefined;
                  if (k) onSelectStatus(k);
                }
              : undefined
          }
        />
      </div>

      <div className="xl:col-span-6 min-w-0">
        <InteractiveDonutCard
          title={`Payment Channel Mix (${getMonthName(selectedMonth)})`}
          subtitle="Principal & fine collected by bKash, Nagad, Rocket, Bank & Cash"
          centerLabel="Collected"
          centerValue={formatBDT(totalChannelCollected)}
          data={channelDonut}
          currency
          delay={0.14}
          pulseStamp={pulseStamp}
        />
      </div>
    </section>
  );
};

// 4. AdminFines Charts
export const FinesAnalyticsCharts: React.FC<{
  totalCollected: number;
  totalPending: number;
  totalWaivedCount: number;
  memberFineRows: { code: string; Paid: number; Pending: number }[];
  pulseStamp?: number;
}> = ({ totalCollected, totalPending, totalWaivedCount, memberFineRows, pulseStamp = 0 }) => {
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const toggleSeries = (k: string) => setHidden((prev) => ({ ...prev, [k]: !prev[k] }));

  const donutData: DonutDatum[] = [
    { name: 'Collected Pool', value: totalCollected, color: COLOR_BRASS },
    { name: 'Pending Fine', value: totalPending, color: COLOR_DANGER },
    { name: 'Waived Cycles', value: totalWaivedCount * 50, color: COLOR_TEAL },
  ];

  return (
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <div className="xl:col-span-5 min-w-0">
        <InteractiveDonutCard
          title="Club Fine Pool Status"
          subtitle="Late fee pool collected vs pending & waived"
          centerLabel="Collected"
          centerValue={formatBDT(totalCollected)}
          data={donutData}
          currency
          delay={0.08}
          pulseStamp={pulseStamp}
        />
      </div>

      <div className="xl:col-span-7 min-w-0">
        <ChartFrame
          title="Member Fine Exposure"
          subtitle="Paid vs outstanding late fees per member (split across active shares)"
          legend={[
            { key: 'Paid', label: 'Fine Paid', color: COLOR_BRASS },
            { key: 'Pending', label: 'Fine Pending', color: COLOR_DANGER },
          ]}
          hiddenSeries={hidden}
          onToggleSeries={toggleSeries}
          empty={memberFineRows.length === 0}
          delay={0.14}
          pulseStamp={pulseStamp}
        >
          {(isFs) => (
            <div className={`w-full ${isFs ? 'h-[420px]' : 'h-[230px]'}`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={isFs ? memberFineRows : memberFineRows.slice(0, 12)}
                  margin={{ top: 8, right: 8, left: -8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                  <XAxis dataKey="code" tick={{ fontSize: 12, fill: AXIS_COLOR }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: AXIS_COLOR }} axisLine={false} tickLine={false} />
                  <RechartsTooltip content={<DarkChartTooltip />} cursor={{ fill: 'rgba(154,164,178,0.06)' }} />
                  {!hidden.Paid && (
                    <Bar dataKey="Paid" fill={COLOR_BRASS} radius={[4, 4, 0, 0]} maxBarSize={26} animationDuration={750} />
                  )}
                  {!hidden.Pending && (
                    <Bar dataKey="Pending" fill={COLOR_DANGER} radius={[4, 4, 0, 0]} maxBarSize={26} animationDuration={750} />
                  )}
                  {memberFineRows.length > 6 && (
                    <Brush dataKey="code" height={20} stroke="#2A2F3A" fill="#121419" travellerWidth={8} />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartFrame>
      </div>
    </section>
  );
};

// 5. AdminPaymentHistory Charts
export const PaymentHistoryCharts: React.FC<{
  dues: MonthlyDue[];
  pulseStamp?: number;
}> = ({ dues, pulseStamp = 0 }) => {
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const toggleSeries = (k: string) => setHidden((prev) => ({ ...prev, [k]: !prev[k] }));

  const { channelDonut, runningAreaData } = useMemo(() => {
    const channelMap = new Map<string, number>();
    const monthMap = new Map<string, { label: string; Monthly: number; Fine: number }>();

    dues.forEach((d) => {
      const bd = calculateDueBreakdown(d, d.member?.shares_count);
      if (bd.totalPaid > 0) {
        const method = resolvePaymentMethod(d);
        channelMap.set(method, (channelMap.get(method) || 0) + bd.totalPaid);

        const sortKey = `${d.year}-${String(d.month).padStart(2, '0')}`;
        const cur = monthMap.get(sortKey) || {
          label: `${getMonthName(d.month).slice(0, 3)} ${String(d.year).slice(-2)}`,
          Monthly: 0,
          Fine: 0,
        };
        cur.Monthly += bd.totalPaid;
        cur.Fine += bd.finePaid;
        monthMap.set(sortKey, cur);
      }
    });

    const palette = [COLOR_BLUE, COLOR_TEAL, COLOR_BRASS, COLOR_SUCCESS, COLOR_VIOLET];
    const donut: DonutDatum[] = Array.from(channelMap.entries())
      .map(([name, value], i) => ({
        name,
        value,
        color: palette[i % palette.length],
      }))
      .sort((a, b) => b.value - a.value);

    let cumulative = 0;
    const areaRows = Array.from(monthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => {
        cumulative += v.Monthly;
        return {
          label: v.label,
          Monthly: v.Monthly,
          RunningTotal: cumulative,
        };
      });

    return { channelDonut: donut, runningAreaData: areaRows };
  }, [dues]);

  return (
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <div className="xl:col-span-5 min-w-0">
        <InteractiveDonutCard
          title="Filtered Payment Channels"
          subtitle="Collection share across gateways in current view"
          centerLabel="Total Paid"
          centerValue={formatBDT(channelDonut.reduce((s, c) => s + c.value, 0))}
          data={channelDonut}
          currency
          pulseStamp={pulseStamp}
        />
      </div>

      <div className="xl:col-span-7 min-w-0">
        <ChartFrame
          title="Running Total Collection Area"
          subtitle="Cumulative collected balance and monthly inflow across filtered periods"
          legend={[
            { key: 'RunningTotal', label: 'Running Total', color: COLOR_TEAL },
            { key: 'Monthly', label: 'Monthly Inflow', color: COLOR_BLUE },
          ]}
          hiddenSeries={hidden}
          onToggleSeries={toggleSeries}
          empty={runningAreaData.length === 0}
          pulseStamp={pulseStamp}
        >
          {(isFs) => (
            <div className={`w-full ${isFs ? 'h-[400px]' : 'h-[235px]'}`}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={runningAreaData} margin={{ top: 10, right: 12, left: -6, bottom: 4 }}>
                  <defs>
                    <linearGradient id="runningTotalAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={COLOR_TEAL} stopOpacity={0.34} />
                      <stop offset="95%" stopColor={COLOR_TEAL} stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: AXIS_COLOR }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 12, fill: AXIS_COLOR }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `৳${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                  />
                  <RechartsTooltip content={<DarkChartTooltip />} cursor={{ stroke: 'rgba(154,164,178,0.28)' }} />
                  {!hidden.Monthly && (
                    <Bar dataKey="Monthly" fill={COLOR_BLUE} fillOpacity={0.55} radius={[4, 4, 0, 0]} maxBarSize={22} animationDuration={700} />
                  )}
                  {!hidden.RunningTotal && (
                    <Area
                      type="monotone"
                      dataKey="RunningTotal"
                      name="Running Total"
                      stroke={COLOR_TEAL}
                      strokeWidth={2.5}
                      fill="url(#runningTotalAreaGrad)"
                      dot={(props: { cx?: number; cy?: number; index?: number }) => {
                        if (props.index !== runningAreaData.length - 1 || props.cx == null || props.cy == null) {
                          return <g key={`dot-${props.index}`} />;
                        }
                        return (
                          <g key={`dot-last-${props.index}`}>
                            <circle cx={props.cx} cy={props.cy} r={7} fill={COLOR_TEAL} opacity={0.28} />
                            <circle cx={props.cx} cy={props.cy} r={3.5} fill={COLOR_TEAL} />
                          </g>
                        );
                      }}
                      animationDuration={850}
                    />
                  )}
                  {runningAreaData.length > 6 && (
                    <Brush dataKey="label" height={20} stroke="#2A2F3A" fill="#121419" travellerWidth={8} />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartFrame>
      </div>
    </section>
  );
};

// 6. AdminTreasury Charts
export const TreasuryAnalyticsCharts: React.FC<{
  currentBankBalance: number;
  cashInHandBalance: number;
  totalBankDeposited: number;
  totalBankInterest: number;
  totalBankCharges: number;
  totalClubExpenses: number;
  bankDeposits: BankDeposit[];
  clubExpenses: ClubExpense[];
  pulseStamp?: number;
}> = ({
  totalBankInterest,
  totalBankCharges,
  totalClubExpenses,
  bankDeposits,
  clubExpenses,
  pulseStamp = 0,
}) => {
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const toggleSeries = (k: string) => setHidden((prev) => ({ ...prev, [k]: !prev[k] }));

  const EXPENSE_LABELS: Record<string, string> = {
    account_opening: 'Account Opening',
    bank_charge: 'Bank Fee',
    operational: 'Operations',
    event: 'Meeting / Event',
    welfare: 'Welfare',
    other: 'Other',
  };

  const expenseCategoryDonut: DonutDatum[] = useMemo(() => {
    const map = new Map<string, number>();
    clubExpenses.forEach((e) => {
      const amt = Number(e.amount || 0);
      if (amt <= 0) return;
      const label = EXPENSE_LABELS[e.category] || e.category || 'Other';
      map.set(label, (map.get(label) || 0) + amt);
    });
    if (totalBankCharges > 0) {
      map.set('Bank Charges & VAT', (map.get('Bank Charges & VAT') || 0) + totalBankCharges);
    }
    const palette = [COLOR_DANGER, COLOR_WARNING, COLOR_VIOLET, COLOR_BLUE, COLOR_BRASS, COLOR_TEAL];
    return Array.from(map.entries())
      .map(([name, value], idx) => ({
        name,
        value,
        color: palette[idx % palette.length],
      }))
      .sort((a, b) => b.value - a.value);
  }, [clubExpenses, totalBankCharges]);

  const monthlyCashflowArea = useMemo(() => {
    const map = new Map<string, { month: string; Credits: number; Outflows: number }>();

    bankDeposits.forEach((b) => {
      const key = String(b.deposited_at || '').slice(0, 7);
      if (!key) return;
      const cur = map.get(key) || { month: key, Credits: 0, Outflows: 0 };
      const type = b.entry_type || 'deposit';
      const amt = Number(b.amount || 0);
      if (type === 'deposit' || type === 'interest') cur.Credits += amt;
      else cur.Outflows += amt;
      map.set(key, cur);
    });

    clubExpenses.forEach((e) => {
      const key = String(e.expense_date || '').slice(0, 7);
      if (!key) return;
      const cur = map.get(key) || { month: key, Credits: 0, Outflows: 0 };
      cur.Outflows += Number(e.amount || 0);
      map.set(key, cur);
    });

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-18)
      .map(([, v]) => v);
  }, [bankDeposits, clubExpenses]);

  const totalExpCombined = totalBankCharges + totalClubExpenses;

  return (
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <div className="xl:col-span-5 min-w-0">
        <InteractiveDonutCard
          title="Expense Category Mix"
          subtitle={`Outflows by category · Interest earned: ${formatBDT(totalBankInterest)}`}
          centerLabel="Total Outflow"
          centerValue={formatBDT(totalExpCombined)}
          data={expenseCategoryDonut}
          currency
          delay={0.08}
          pulseStamp={pulseStamp}
        />
      </div>

      <div className="xl:col-span-7 min-w-0">
        <ChartFrame
          title="Monthly Cashflow Area"
          subtitle="Bank credits (deposits & interest) vs charges, withdrawals & club expenses"
          legend={[
            { key: 'Credits', label: 'Bank Credits', color: COLOR_TEAL },
            { key: 'Outflows', label: 'Outflows / Exp.', color: COLOR_DANGER },
          ]}
          hiddenSeries={hidden}
          onToggleSeries={toggleSeries}
          empty={monthlyCashflowArea.length === 0}
          delay={0.14}
          pulseStamp={pulseStamp}
        >
          {(isFs) => (
            <div className={`w-full ${isFs ? 'h-[420px]' : 'h-[235px]'}`}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyCashflowArea} margin={{ top: 10, right: 12, left: -8, bottom: 4 }}>
                  <defs>
                    <linearGradient id="treasuryCreditsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={COLOR_TEAL} stopOpacity={0.34} />
                      <stop offset="95%" stopColor={COLOR_TEAL} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="treasuryOutflowsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={COLOR_DANGER} stopOpacity={0.28} />
                      <stop offset="95%" stopColor={COLOR_DANGER} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: AXIS_COLOR }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 12, fill: AXIS_COLOR }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `৳${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                  />
                  <RechartsTooltip content={<DarkChartTooltip />} cursor={{ stroke: 'rgba(154,164,178,0.28)' }} />
                  {!hidden.Credits && (
                    <Area
                      type="monotone"
                      dataKey="Credits"
                      stroke={COLOR_TEAL}
                      strokeWidth={2.3}
                      fill="url(#treasuryCreditsGrad)"
                      animationDuration={800}
                    />
                  )}
                  {!hidden.Outflows && (
                    <Area
                      type="monotone"
                      dataKey="Outflows"
                      stroke={COLOR_DANGER}
                      strokeWidth={2.1}
                      fill="url(#treasuryOutflowsGrad)"
                      animationDuration={800}
                    />
                  )}
                  {monthlyCashflowArea.length > 6 && (
                    <Brush dataKey="month" height={20} stroke="#2A2F3A" fill="#121419" travellerWidth={8} />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartFrame>
      </div>
    </section>
  );
};

// 7. AdminProjects Charts
export const ProjectsAnalyticsCharts: React.FC<{
  projects: ClubProject[];
  pulseStamp?: number;
}> = ({ projects, pulseStamp = 0 }) => {
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const toggleSeries = (k: string) => setHidden((prev) => ({ ...prev, [k]: !prev[k] }));

  const { categoryDonut, performanceBar, plBars, totalInvested } = useMemo(() => {
    const catTotals = new Map<string, number>();
    let invested = 0;

    const bars = projects.map((p) => {
      const m = getProjectNetProfitLoss(p);
      invested += m.totalCost;
      const catLabel = PROJECT_CATEGORY_META[p.category]?.label || p.category;
      catTotals.set(catLabel, (catTotals.get(catLabel) || 0) + m.totalCost);
      return {
        name: p.name.length > 14 ? `${p.name.slice(0, 14)}…` : p.name,
        Cost: m.totalCost,
        Return: m.saleAmount,
      };
    });

    const netPlRows = projects
      .map((p) => {
        const m = getProjectNetProfitLoss(p);
        return {
          name: p.name.length > 14 ? `${p.name.slice(0, 14)}…` : p.name,
          NetPL: m.isSettled ? m.netProfitLoss : 0,
          isSettled: m.isSettled,
        };
      })
      .filter((r) => r.isSettled);

    const palette = [COLOR_BRASS, COLOR_BLUE, COLOR_SUCCESS, COLOR_TEAL, COLOR_DANGER, COLOR_VIOLET];
    const donut: DonutDatum[] = Array.from(catTotals.entries()).map(([name, value], idx) => ({
      name,
      value,
      color: palette[idx % palette.length],
    }));

    return {
      categoryDonut: donut,
      performanceBar: bars,
      plBars: netPlRows,
      totalInvested: invested,
    };
  }, [projects]);

  return (
    <section className="space-y-4">
      {/* Row 1: Invested vs Return Bars (Hero) & Sector Allocation Donut */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 min-w-0">
          <ChartFrame
            title="Invested vs Sale Return"
            subtitle="Total cost (purchase + expenses) compared against realized returns per project"
            legend={[
              { key: 'Cost', label: 'Total Cost', color: COLOR_WARNING },
              { key: 'Return', label: 'Sale Return', color: COLOR_SUCCESS },
            ]}
            hiddenSeries={hidden}
            onToggleSeries={toggleSeries}
            empty={performanceBar.length === 0}
            delay={0.04}
            pulseStamp={pulseStamp}
          >
            {(isFs) => (
              <div className={`w-full ${isFs ? 'h-[420px]' : 'h-[240px]'}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={isFs ? performanceBar : performanceBar.slice(0, 10)}
                    margin={{ top: 8, right: 8, left: -8, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: AXIS_COLOR }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fontSize: 12, fill: AXIS_COLOR }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `৳${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                    />
                    <RechartsTooltip content={<DarkChartTooltip />} cursor={{ fill: 'rgba(154,164,178,0.06)' }} />
                    {!hidden.Cost && (
                      <Bar dataKey="Cost" fill={COLOR_WARNING} radius={[4, 4, 0, 0]} maxBarSize={28} animationDuration={750} />
                    )}
                    {!hidden.Return && (
                      <Bar dataKey="Return" fill={COLOR_SUCCESS} radius={[4, 4, 0, 0]} maxBarSize={28} animationDuration={750} />
                    )}
                    {performanceBar.length > 6 && (
                      <Brush dataKey="name" height={20} stroke="#2A2F3A" fill="#121419" travellerWidth={8} />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartFrame>
        </div>

        <div className="xl:col-span-5 min-w-0">
          <InteractiveDonutCard
            title="Investment by Sector"
            subtitle="Capital deployed across project categories"
            centerLabel="Invested"
            centerValue={formatBDT(totalInvested)}
            data={categoryDonut}
            currency
            delay={0.08}
            pulseStamp={pulseStamp}
          />
        </div>
      </div>

      {/* Row 2: Realized Net Profit / Loss Chart */}
      <ChartFrame
        title="Realized Profit / Loss by Project"
        subtitle="Net gain (green) or net loss (red) across settled club investments"
        legend={[
          { key: 'Profit', label: 'Net Profit', color: COLOR_SUCCESS },
          { key: 'Loss', label: 'Net Loss', color: COLOR_DANGER },
        ]}
        empty={plBars.length === 0}
        delay={0.12}
        pulseStamp={pulseStamp}
      >
        {(isFs) => (
          <div className={`w-full ${isFs ? 'h-[400px]' : 'h-[220px]'}`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={plBars} margin={{ top: 10, right: 12, left: -8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: AXIS_COLOR }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 12, fill: AXIS_COLOR }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `৳${Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                />
                <ReferenceLine y={0} stroke="rgba(154,164,178,0.45)" />
                <RechartsTooltip content={<DarkChartTooltip />} cursor={{ fill: 'rgba(154,164,178,0.06)' }} />
                <Bar dataKey="NetPL" name="Net P&L" radius={[4, 4, 4, 4]} maxBarSize={36} animationDuration={750}>
                  {plBars.map((row) => (
                    <Cell
                      key={row.name}
                      fill={row.NetPL >= 0 ? COLOR_SUCCESS : COLOR_DANGER}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartFrame>
    </section>
  );
};

// 8. AdminReports Charts
export const ReportsAnalyticsCharts: React.FC<{
  selectedYear: number;
  monthSummaries: MonthSummary[];
  totalCollected: number;
  totalOutstanding: number;
  pulseStamp?: number;
}> = ({ selectedYear, monthSummaries, totalCollected, totalOutstanding, pulseStamp = 0 }) => {
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const toggleSeries = (k: string) => setHidden((prev) => ({ ...prev, [k]: !prev[k] }));

  const rateDonut: DonutDatum[] = [
    { name: 'Collected', value: totalCollected, color: COLOR_BLUE },
    { name: 'Outstanding', value: totalOutstanding, color: COLOR_DANGER },
  ];

  const areaData = useMemo(() => {
    let latestIdx = -1;
    monthSummaries.forEach((m, idx) => {
      if (m.collected > 0) latestIdx = idx;
    });
    return monthSummaries.map((m, idx) => ({
      month: m.shortLabel,
      Target: m.target,
      Collected: m.collected,
      isLatest: idx === latestIdx,
    }));
  }, [monthSummaries]);

  const attainment =
    totalCollected + totalOutstanding > 0
      ? Math.round((totalCollected / (totalCollected + totalOutstanding)) * 100)
      : 100;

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
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <div className="xl:col-span-5 min-w-0">
        <InteractiveDonutCard
          title={`FY ${selectedYear} Attainment Rate`}
          subtitle="Collected principal vs remaining unpaid balance"
          centerLabel="Attainment"
          centerValue={`${attainment}%`}
          data={rateDonut}
          currency
          delay={0.08}
          pulseStamp={pulseStamp}
        />
      </div>

      <div className="xl:col-span-7 min-w-0">
        <ChartFrame
          title={`FY ${selectedYear} Target vs Collected Curve`}
          subtitle="12-month billing target trajectory compared with verified payments"
          legend={[
            { key: 'Collected', label: 'Collected', color: COLOR_BLUE },
            { key: 'Target', label: 'Target', color: COLOR_BRASS, dashed: true },
          ]}
          hiddenSeries={hidden}
          onToggleSeries={toggleSeries}
          empty={!areaData.some((d) => d.Collected > 0 || d.Target > 0)}
          delay={0.14}
          pulseStamp={pulseStamp}
        >
          {(isFs) => (
            <div className={`relative w-full overflow-hidden ${isFs ? 'h-[420px]' : 'h-[230px]'}`}>
              <div
                aria-hidden="true"
                className="adm-chart-shine pointer-events-none absolute inset-y-4 left-0 w-24 z-10"
                style={{
                  background:
                    'linear-gradient(90deg, transparent, rgba(91,141,239,0.09), transparent)',
                }}
              />
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={areaData} margin={{ top: 8, right: 12, left: -8, bottom: 4 }}>
                  <defs>
                    <linearGradient id="reportCollectedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={COLOR_BLUE} stopOpacity={0.38} />
                      <stop offset="60%" stopColor={COLOR_TEAL} stopOpacity={0.12} />
                      <stop offset="100%" stopColor={COLOR_TEAL} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: AXIS_COLOR }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 12, fill: AXIS_COLOR }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `৳${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                  />
                  <RechartsTooltip content={<DarkChartTooltip />} cursor={{ stroke: 'rgba(154,164,178,0.28)', strokeDasharray: '3 3' }} />
                  {!hidden.Collected && (
                    <Area
                      type="monotone"
                      dataKey="Collected"
                      stroke={COLOR_BLUE}
                      fill="url(#reportCollectedGrad)"
                      strokeWidth={2.4}
                      dot={renderLatestDot}
                      activeDot={{ r: 5, fill: COLOR_TEAL, stroke: '#0E1014', strokeWidth: 2 }}
                      animationDuration={850}
                    />
                  )}
                  {!hidden.Target && (
                    <Line
                      type="monotone"
                      dataKey="Target"
                      stroke={COLOR_BRASS}
                      strokeDasharray="5 4"
                      strokeWidth={1.8}
                      dot={false}
                      animationDuration={700}
                    />
                  )}
                  <Brush dataKey="month" height={20} stroke="#2A2F3A" fill="#121419" travellerWidth={8} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartFrame>
      </div>
    </section>
  );
};

// 9. AdminNotices Charts
export const NoticesAnalyticsCharts: React.FC<{
  announcements: ClubAnnouncement[];
  settledCount: number;
  unpaidCount: number;
  pulseStamp?: number;
}> = ({ announcements, settledCount, unpaidCount, pulseStamp = 0 }) => {
  const categoryDonut = useMemo<DonutDatum[]>(() => {
    const counts = { general: 0, finance: 0, event: 0, urgent: 0 };
    announcements.forEach((a) => {
      counts[a.category] = (counts[a.category] || 0) + 1;
    });
    return [
      { name: 'General', value: counts.general, color: COLOR_BLUE },
      { name: 'Finance', value: counts.finance, color: COLOR_BRASS },
      { name: 'Event', value: counts.event, color: COLOR_TEAL },
      { name: 'Urgent', value: counts.urgent, color: COLOR_DANGER },
    ];
  }, [announcements]);

  const timelineBars = useMemo(() => {
    const map = new Map<string, { label: string; Notices: number }>();
    announcements.forEach((a) => {
      const iso = String(a.created_at || '').slice(0, 7);
      if (!iso) return;
      const cur = map.get(iso) || { label: iso, Notices: 0 };
      cur.Notices += 1;
      map.set(iso, cur);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([, v]) => v);
  }, [announcements]);

  return (
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <div className="xl:col-span-5 min-w-0">
        <InteractiveDonutCard
          title="Announcement Categories"
          subtitle={`Published club bulletins · ${settledCount} settled / ${unpaidCount} reminder target`}
          centerLabel="Bulletins"
          centerValue={String(announcements.length)}
          data={categoryDonut}
          currency={false}
          pulseStamp={pulseStamp}
        />
      </div>

      <div className="xl:col-span-7 min-w-0">
        <ChartFrame
          title="Notice Publishing Timeline"
          subtitle="Number of official announcements published per month"
          legend={[{ key: 'Notices', label: 'Notices Published', color: COLOR_TEAL }]}
          empty={timelineBars.length === 0}
          pulseStamp={pulseStamp}
        >
          {(isFs) => (
            <div className={`w-full ${isFs ? 'h-[380px]' : 'h-[215px]'}`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={timelineBars} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: AXIS_COLOR }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: AXIS_COLOR }} axisLine={false} tickLine={false} />
                  <RechartsTooltip content={<DarkChartTooltip currency={false} />} cursor={{ fill: 'rgba(154,164,178,0.06)' }} />
                  <Bar dataKey="Notices" fill={COLOR_TEAL} radius={[6, 6, 0, 0]} maxBarSize={42} animationDuration={750} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartFrame>
      </div>
    </section>
  );
};

// 10. AdminSettings Charts
export const SettingsDataCharts: React.FC<{
  membersCount: number;
  duesCount: number;
  bankCount: number;
  expensesCount: number;
  projectsCount: number;
  pulseStamp?: number;
}> = ({ membersCount, duesCount, bankCount, expensesCount, projectsCount, pulseStamp = 0 }) => {
  const footprintDonut: DonutDatum[] = [
    { name: 'Monthly Dues Rows', value: duesCount, color: COLOR_BLUE },
    { name: 'Members', value: membersCount, color: COLOR_TEAL },
    { name: 'Bank Entries', value: bankCount, color: COLOR_SUCCESS },
    { name: 'Expenses & Projects', value: expensesCount + projectsCount, color: COLOR_BRASS },
  ];

  const barData = [
    { table: 'Members', Records: membersCount },
    { table: 'Dues Ledger', Records: duesCount },
    { table: 'Bank A/C', Records: bankCount },
    { table: 'Expenses', Records: expensesCount },
    { table: 'Projects', Records: projectsCount },
  ];

  return (
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <div className="xl:col-span-5 min-w-0">
        <InteractiveDonutCard
          title="System Ledger Footprint"
          subtitle="Live synchronized records across all modules"
          centerLabel="Records"
          centerValue={String(membersCount + duesCount + bankCount + expensesCount + projectsCount)}
          data={footprintDonut}
          currency={false}
          pulseStamp={pulseStamp}
        />
      </div>

      <div className="xl:col-span-7 min-w-0">
        <ChartFrame
          title="Database Module Distribution"
          subtitle="Record density by club accounting table"
          empty={barData.every((d) => d.Records === 0)}
          pulseStamp={pulseStamp}
        >
          {(isFs) => (
            <div className={`w-full ${isFs ? 'h-[380px]' : 'h-[210px]'}`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 8, right: 8, left: -8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                  <XAxis dataKey="table" tick={{ fontSize: 12, fill: AXIS_COLOR }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: AXIS_COLOR }} axisLine={false} tickLine={false} />
                  <RechartsTooltip content={<DarkChartTooltip currency={false} />} cursor={{ fill: 'rgba(154,164,178,0.06)' }} />
                  <Bar dataKey="Records" fill={COLOR_BRASS} radius={[6, 6, 0, 0]} maxBarSize={38} animationDuration={750} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartFrame>
      </div>
    </section>
  );
};
