import React, { useMemo, useState } from 'react';
import { Member, MonthlyDue } from '../../../types';
import { SHORT_MONTH_NAMES, formatBDT, getMonthName } from '../../../utils/formatters';
import { calculateDueBreakdown, parseLocalDate } from '../../../utils/fineCalculator';
import { ChartFrame, MemberAvatar } from './AnalyticsPrimitives';
import { Search } from 'lucide-react';

interface MemberDuesHeatmapProps {
  members: Member[];
  monthlyDues: MonthlyDue[];
  selectedYear: number;
  canEditAdmin: boolean;
  onSelectCell: (payload: {
    existingDue: MonthlyDue | null;
    memberId: string;
    month: number;
    year: number;
  }) => void;
  pulseStamp?: number;
}

type CellState = 'paid' | 'partial' | 'unpaid' | 'future' | 'prejoin';

const STATE_META: Record<
  Exclude<CellState, 'future' | 'prejoin'>,
  { label: string; color: string; bg: string }
> = {
  paid: { label: 'Paid', color: '#3FB984', bg: 'rgba(63, 185, 132, 0.28)' },
  partial: { label: 'Partial', color: '#E5A84B', bg: 'rgba(229, 168, 75, 0.28)' },
  unpaid: { label: 'Unpaid', color: '#F06A6A', bg: 'rgba(240, 106, 106, 0.22)' },
};

export const MemberDuesHeatmap: React.FC<MemberDuesHeatmapProps> = ({
  members,
  monthlyDues,
  selectedYear,
  canEditAdmin,
  onSelectCell,
  pulseStamp = 0,
}) => {
  const [search, setSearch] = useState('');
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const toggleSeries = (k: string) => setHidden((prev) => ({ ...prev, [k]: !prev[k] }));

  const activeMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members
      .filter((m) => m.status === 'active')
      .filter((m) => {
        if (!q) return true;
        return (
          m.full_name.toLowerCase().includes(q) ||
          m.member_code.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.member_code.localeCompare(b.member_code));
  }, [members, search]);

  const dueLookup = useMemo(() => {
    const map = new Map<string, MonthlyDue>();
    monthlyDues.forEach((d) => {
      if (d.year === selectedYear) {
        map.set(`${d.member_id}:${d.month}`, d);
      }
    });
    return map;
  }, [monthlyDues, selectedYear]);

  const now = new Date();
  const currentPeriodKey = now.getFullYear() * 100 + (now.getMonth() + 1);

  return (
    <ChartFrame
      title={`Member Dues Heatmap (${selectedYear})`}
      subtitle="Members × Months · Click any cell to open or record that payment"
      legend={[
        { key: 'paid', label: 'Paid', color: '#3FB984' },
        { key: 'partial', label: 'Partial', color: '#E5A84B' },
        { key: 'unpaid', label: 'Unpaid', color: '#F06A6A' },
      ]}
      hiddenSeries={hidden}
      onToggleSeries={toggleSeries}
      empty={members.filter((m) => m.status === 'active').length === 0}
      delay={0.2}
      pulseStamp={pulseStamp}
      headerRight={
        <div className="relative w-full sm:w-48">
          <Search className="w-3.5 h-3.5 text-[#9AA4B2] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter member..."
            aria-label="Filter heatmap members"
            className="w-full min-h-[44px] sm:min-h-[32px] pl-8 pr-2.5 rounded-lg bg-[#121419] border border-[#2A2F3A] text-[12px] text-[#EDEFF3] placeholder:text-[#9AA4B2] focus:outline-none focus:border-[#5B8DEF]"
          />
        </div>
      }
    >
      {(isFs) => (
        <div
          className={`overflow-x-auto overflow-y-auto ${
            isFs ? 'max-h-[520px]' : 'max-h-[360px]'
          } -mx-1 px-1`}
        >
          {activeMembers.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#9AA4B2]">
              No matching active members found.
            </p>
          ) : (
            <table className="w-full min-w-[780px] border-separate border-spacing-1 text-[12px]">
              <thead className="sticky top-0 z-10 bg-[#171A21]">
                <tr>
                  <th className="sticky left-0 z-20 bg-[#171A21] text-left font-medium text-[#9AA4B2] px-2 py-2 min-w-[175px]">
                    Member
                  </th>
                  {SHORT_MONTH_NAMES.map((mLabel, idx) => (
                    <th
                      key={mLabel}
                      className="text-center font-medium text-[#9AA4B2] px-1 py-2 min-w-[46px]"
                      title={`${getMonthName(idx + 1)} ${selectedYear}`}
                    >
                      {mLabel}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {activeMembers.map((member) => {
                  const joinParsed = parseLocalDate(member.join_date || '2024-04-01');
                  const joinPeriodKey =
                    joinParsed.getFullYear() * 100 + (joinParsed.getMonth() + 1);

                  return (
                    <tr key={member.id}>
                      <td className="sticky left-0 z-10 bg-[#171A21] pr-2 py-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <MemberAvatar
                            name={member.full_name}
                            memberCode={member.member_code}
                            src={member.profile_image_url}
                            size="xs"
                          />
                          <div className="min-w-0 leading-tight">
                            <span className="text-[12px] font-medium text-[#EDEFF3] truncate block max-w-[130px]">
                              {member.full_name}
                            </span>
                            <span className="text-[12px] text-[#9AA4B2] font-mono">
                              {member.member_code}
                            </span>
                          </div>
                        </div>
                      </td>

                      {SHORT_MONTH_NAMES.map((mLabel, idx) => {
                        const month = idx + 1;
                        const periodKey = selectedYear * 100 + month;
                        const due = dueLookup.get(`${member.id}:${month}`) || null;

                        let state: CellState = 'unpaid';
                        let tooltipText = `${member.full_name} · ${mLabel} ${selectedYear}`;

                        if (periodKey < joinPeriodKey && !due) {
                          state = 'prejoin';
                          tooltipText += ' · Before join date';
                        } else if (!due && periodKey > currentPeriodKey) {
                          state = 'future';
                          tooltipText += ' · Upcoming';
                        } else if (due) {
                          const bd = calculateDueBreakdown(due, member.shares_count, now);
                          if (bd.isFullySettled || due.status === 'paid') {
                            state = 'paid';
                            tooltipText += ` · Paid ${formatBDT(due.amount_paid)}`;
                          } else if (due.status === 'partial' || due.amount_paid > 0) {
                            state = 'partial';
                            tooltipText += ` · Partial ${formatBDT(due.amount_paid)} / Due ${formatBDT(bd.totalOutstanding)}`;
                          } else {
                            state = 'unpaid';
                            tooltipText += ` · Unpaid ${formatBDT(bd.totalOutstanding)}`;
                          }
                        } else {
                          state = 'unpaid';
                          tooltipText += ` · Unpaid ${formatBDT(member.monthly_contribution || 500)}`;
                        }

                        const isDimmed =
                          (state === 'paid' && hidden.paid) ||
                          (state === 'partial' && hidden.partial) ||
                          (state === 'unpaid' && hidden.unpaid);

                        if (state === 'prejoin' || state === 'future') {
                          return (
                            <td key={month} className="p-0.5 text-center">
                              <div
                                title={tooltipText}
                                className="h-9 min-w-[42px] rounded-md bg-[#1F232C]/50 border border-[#2A2F3A]/40 flex items-center justify-center text-[#9AA4B2]/40"
                              >
                                —
                              </div>
                            </td>
                          );
                        }

                        const meta = STATE_META[state];
                        return (
                          <td key={month} className="p-0.5 text-center">
                            <button
                              type="button"
                              title={tooltipText}
                              disabled={!canEditAdmin && !due}
                              onClick={() =>
                                onSelectCell({
                                  existingDue: due,
                                  memberId: member.id,
                                  month,
                                  year: selectedYear,
                                })
                              }
                              className="w-full h-9 min-w-[42px] rounded-md border text-[12px] font-medium cursor-pointer transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-[#5B8DEF] disabled:cursor-default tabular-nums"
                              style={{
                                backgroundColor: meta.bg,
                                borderColor: `${meta.color}55`,
                                color: meta.color,
                                opacity: isDimmed ? 0.16 : 1,
                              }}
                              aria-label={tooltipText}
                            >
                              {state === 'paid' ? '✓' : state === 'partial' ? '◐' : '·'}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </ChartFrame>
  );
};
