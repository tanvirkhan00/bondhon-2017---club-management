import React, { memo, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts';
import { Member, MemberFinancialSummary } from '../types';
import { calculateDueBreakdown, MonthlyDueWithMeta } from '../utils/fineCalculator';
import { formatBDT } from '../utils/formatters';
import { ChartFrame, AnimatedNumber } from './admin/analytics/AnalyticsPrimitives';

interface MemberAnalyticsChartProps {
  member: Member;
  ledger: MonthlyDueWithMeta[];
  summary: MemberFinancialSummary;
}

interface ChartSlice {
  key: string;
  name: string;
  value: number;
  color: string;
  description: string;
}

const MemberChartTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ payload?: ChartSlice }>;
  totalMonths: number;
}> = ({ active, payload, totalMonths }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  const pct = totalMonths > 0 ? ((item.value / totalMonths) * 100).toFixed(2).replace(/\.00$/, '') : '0';

  return (
    <div className="rounded-xl bg-[#0E1014]/95 backdrop-blur-md border border-[#2A2F3A] shadow-xl px-3.5 py-2.5 text-xs text-[#EDEFF3]">
      <div className="flex items-center gap-2 font-bold text-[#EDEFF3]">
        <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: item.color }} />
        <span>{item.name}</span>
      </div>
      <div className="mt-1 font-mono tabular-nums text-[#3DD6C6] font-bold">
        {item.value} {item.value === 1 ? 'month' : 'months'}{' '}
        <span className="text-[#9AA4B2] font-normal">({pct}%)</span>
      </div>
      <p className="text-xs text-[#9AA4B2] mt-0.5">{item.description}</p>
    </div>
  );
};

export const MemberAnalyticsChart: React.FC<MemberAnalyticsChartProps> = memo(
  ({ member, ledger, summary }) => {
    const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
    const [hiddenSeries, setHiddenSeries] = useState<Record<string, boolean>>({});

    const toggleSeries = (key: string) => {
      setHiddenSeries((prev) => ({ ...prev, [key]: !prev[key] }));
      setHoveredIdx(null);
    };

    const analytics = useMemo(() => {
      const shares = member.shares_count || 1;
      let paidMonths = 0;
      let partialMonths = 0;
      let unpaidOnlyMonths = 0;

      ledger.forEach((d) => {
        const bd = calculateDueBreakdown(d, shares);
        if (d.status === 'paid' && bd.fineOutstanding === 0) {
          paidMonths += 1;
        } else if (Number(d.amount_paid || 0) > 0) {
          partialMonths += 1;
        } else {
          unpaidOnlyMonths += 1;
        }
      });

      const totalMonths = ledger.length;
      const totalUnpaidCombined = partialMonths + unpaidOnlyMonths;
      const completionNum = totalMonths > 0 ? (paidMonths / totalMonths) * 100 : 0;
      const completionLabel =
        totalMonths > 0 ? `${Number(completionNum.toFixed(2))}%` : '0%';

      const totalPaymentsMade = summary.totalPaid + summary.totalFinePaid;

      const slices: ChartSlice[] = [
        {
          key: 'paid',
          name: 'Paid Months',
          value: paidMonths,
          color: '#3FB984',
          description: 'Fully settled monthly cycles',
        },
        ...(partialMonths > 0
          ? [
              {
                key: 'partial',
                name: 'Partial Months',
                value: partialMonths,
                color: '#D6AC62',
                description: 'Partially settled or fine pending',
              },
            ]
          : []),
        {
          key: 'unpaid',
          name: 'Unpaid Months',
          value: partialMonths > 0 ? unpaidOnlyMonths : totalUnpaidCombined,
          color: '#F06A6A',
          description: 'Pending monthly installments',
        },
      ].filter((s) => s.value > 0);

      return {
        totalMonths,
        paidMonths,
        partialMonths,
        unpaidOnlyMonths,
        totalUnpaidCombined,
        completionNum,
        completionLabel,
        totalPaymentsMade,
        slices,
      };
    }, [member.shares_count, ledger, summary.totalPaid, summary.totalFinePaid]);

    const visibleSlices = useMemo(
      () => analytics.slices.filter((s) => !hiddenSeries[s.key]),
      [analytics.slices, hiddenSeries]
    );

    const hoveredSlice = hoveredIdx !== null ? visibleSlices[hoveredIdx] : null;

    return (
      <ChartFrame
        title="Contribution Analytics & Payment Completion"
        subtitle={`Verified monthly dues completion for ${member.full_name} (${analytics.totalMonths} ${
          analytics.totalMonths === 1 ? 'cycle' : 'cycles'
        })`}
        headerRight={
          analytics.totalMonths > 0 ? (
            <span className="text-xs font-mono font-bold text-[#3DD6C6] tabular-nums">
              Paid: {analytics.paidMonths} / {analytics.totalMonths} months ({analytics.completionLabel})
            </span>
          ) : undefined
        }
        legend={analytics.slices.map((s) => ({
          key: s.key,
          label: s.name,
          color: s.color,
        }))}
        hiddenSeries={hiddenSeries}
        onToggleSeries={toggleSeries}
        empty={analytics.totalMonths === 0 || analytics.slices.length === 0}
        emptyText={`No billing cycles recorded yet for ${member.full_name}.`}
      >
        {(isFullscreen) => (
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6">
            {/* Left: Interactive Donut Chart */}
            <div
              className={`lg:col-span-5 relative flex items-center justify-center ${
                isFullscreen ? 'h-80' : 'h-56'
              }`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={visibleSlices}
                    cx="50%"
                    cy="50%"
                    innerRadius={isFullscreen ? 88 : 62}
                    outerRadius={isFullscreen ? 124 : 88}
                    paddingAngle={3}
                    dataKey="value"
                    stroke="none"
                    isAnimationActive={true}
                    animationDuration={550}
                    onMouseEnter={(_, idx) => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  >
                    {visibleSlices.map((entry, idx) => (
                      <Cell
                        key={`member-pie-${entry.key}`}
                        fill={entry.color}
                        opacity={hoveredIdx === null || hoveredIdx === idx ? 1 : 0.4}
                        className="transition-opacity duration-150 cursor-pointer"
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    content={<MemberChartTooltip totalMonths={analytics.totalMonths} />}
                  />
                </PieChart>
              </ResponsiveContainer>

              {/* Center Metric Readout */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
                <span className="text-2xl font-extrabold font-mono tabular-nums text-[#EDEFF3] leading-none">
                  {hoveredSlice ? (
                    `${hoveredSlice.value} mo`
                  ) : (
                    <AnimatedNumber
                      value={analytics.completionNum}
                      formatter={(val) => `${Number(val.toFixed(1))}%`}
                    />
                  )}
                </span>
                <span className="text-xs text-[#9AA4B2] mt-1 truncate max-w-[120px]">
                  {hoveredSlice ? hoveredSlice.name : 'Completed'}
                </span>
              </div>
            </div>

            {/* Right: Interactive Legend Rows + Financial Breakdown */}
            <div className="lg:col-span-7 space-y-4">
              <div className="divide-y divide-[#2A2F3A] text-xs">
                {analytics.slices.map((slice) => {
                  const pct =
                    analytics.totalMonths > 0
                      ? Number(((slice.value / analytics.totalMonths) * 100).toFixed(2))
                      : 0;
                  const isHidden = Boolean(hiddenSeries[slice.key]);
                  const visibleIdx = visibleSlices.findIndex((v) => v.key === slice.key);

                  return (
                    <button
                      type="button"
                      key={slice.key}
                      onClick={() => toggleSeries(slice.key)}
                      onMouseEnter={() => {
                        if (!isHidden && visibleIdx >= 0) setHoveredIdx(visibleIdx);
                      }}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className={`w-full min-h-[44px] py-2.5 flex items-center justify-between gap-3 text-left transition-opacity cursor-pointer hover:bg-[#1F232C]/50 px-2 rounded-lg ${
                        isHidden ? 'opacity-40' : 'opacity-100'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-xs shrink-0"
                          style={{ backgroundColor: slice.color }}
                        />
                        <div className="min-w-0">
                          <span className="font-semibold text-[#EDEFF3] block truncate">
                            {slice.name}
                          </span>
                          <span className="text-xs text-[#9AA4B2] block truncate">
                            {slice.description}
                          </span>
                        </div>
                      </div>

                      <div className="text-right font-mono tabular-nums shrink-0">
                        <span className="font-bold text-[#EDEFF3]">
                          {slice.value} {slice.value === 1 ? 'month' : 'months'}
                        </span>
                        <span className="block text-xs text-[#9AA4B2]">
                          {pct}%
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#2A2F3A] text-xs">
                <div>
                  <span className="text-xs text-[#9AA4B2] block">
                    Principal Paid
                  </span>
                  <span className="font-mono font-bold text-[#3DD6C6] tabular-nums mt-0.5 block">
                    {formatBDT(summary.totalPaid)}
                  </span>
                  {summary.totalFinePaid > 0 && (
                    <span className="text-xs font-mono text-[#D6AC62] block tabular-nums">
                      +{formatBDT(summary.totalFinePaid)} fine → pool
                    </span>
                  )}
                </div>

                <div>
                  <span className="text-xs text-[#9AA4B2] block">
                    Outstanding Due
                  </span>
                  <span
                    className={`font-mono font-bold tabular-nums mt-0.5 block ${
                      summary.totalOutstanding > 0
                        ? 'text-[#F06A6A]'
                        : 'text-[#EDEFF3]'
                    }`}
                  >
                    {formatBDT(summary.totalOutstanding)}
                  </span>
                </div>

                <div>
                  <span className="text-xs text-[#9AA4B2] block">
                    Paid / Unpaid
                  </span>
                  <span className="font-mono font-bold text-[#EDEFF3] tabular-nums mt-0.5 block">
                    {analytics.paidMonths} / {analytics.totalUnpaidCombined} mos
                  </span>
                </div>

                <div>
                  <span className="text-xs text-[#9AA4B2] block">
                    Completion
                  </span>
                  <span className="font-mono font-bold text-[#5B8DEF] tabular-nums mt-0.5 block">
                    {analytics.completionLabel}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </ChartFrame>
    );
  }
);

MemberAnalyticsChart.displayName = 'MemberAnalyticsChart';
