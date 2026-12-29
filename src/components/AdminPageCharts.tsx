import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  AreaChart,
  Area,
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
  parseLocalDate,
} from '../utils/fineCalculator';
import { resolvePaymentMethod } from '../utils/receiptGenerator';
import { getProjectNetProfitLoss, PROJECT_CATEGORY_META } from '../utils/projectAccounting';

interface DonutDatum {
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
    <div className="rounded-xl border border-[#233452] bg-[#0B1220] px-3 py-2 shadow-lg text-xs">
      {label && <p className="font-semibold text-slate-200 mb-1">{label}</p>}
      <div className="space-y-0.5">
        {payload.map((entry, idx) => (
          <div key={`${entry.name}-${idx}`} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-[#9BB0CD]">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || '#38BDF8' }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-mono font-bold text-white tabular-nums">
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
}> = ({ title, subtitle, centerLabel, centerValue, data, currency = true }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const safeData = data.filter((d) => d.value > 0);
  const activeSlice = hoveredIdx !== null ? safeData[hoveredIdx] || null : null;

  return (
    <div className="surface-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 min-w-0">
      <div>
        <h3 className="text-sm font-bold text-[#F3F6FC] truncate">{title}</h3>
        <p className="text-[11px] text-[#9BB0CD] truncate">{subtitle}</p>
      </div>

      {safeData.length === 0 ? (
        <div className="h-44 flex items-center justify-center text-xs text-[#9BB0CD]">
          No chart data recorded yet
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3">
          <div className="sm:col-span-6 h-44 relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={safeData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={44}
                  outerRadius={66}
                  paddingAngle={3}
                  stroke="none"
                  onMouseEnter={(_, idx) => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  {safeData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={entry.color}
                      opacity={hoveredIdx === null || hoveredIdx === idx ? 1 : 0.45}
                    />
                  ))}
                </Pie>
                <RechartsTooltip content={<DarkChartTooltip currency={currency} />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
              <span className="text-[10px] text-[#9BB0CD] truncate max-w-[85px]">
                {activeSlice ? activeSlice.name : centerLabel}
              </span>
              <span className="text-xs font-extrabold font-mono text-white tabular-nums">
                {activeSlice
                  ? currency
                    ? formatBDT(activeSlice.value)
                    : activeSlice.value.toLocaleString('en-US')
                  : centerValue}
              </span>
            </div>
          </div>

          <div className="sm:col-span-6 space-y-2 text-xs min-w-0">
            {safeData.map((item, idx) => (
              <div
                key={item.name}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="flex items-center justify-between gap-2 cursor-default"
              >
                <span className="flex items-center gap-1.5 text-[#9BB0CD] truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="font-mono font-bold text-[#F3F6FC] tabular-nums shrink-0">
                  {currency
                    ? formatBDT(item.value)
                    : item.value.toLocaleString('en-US')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// 1. AdminMembers Charts
export const MemberDirectoryCharts: React.FC<{
  members: Member[];
  monthlyDues: MonthlyDue[];
}> = ({ members, monthlyDues }) => {
  const { tierDonut, topMembersBar } = useMemo(() => {
    const active = members.filter((m) => m.status === 'active');
    const oneShare = active.filter((m) => (m.shares_count || 1) === 1).length;
    const twoShare = active.filter((m) => (m.shares_count || 1) === 2).length;
    const threePlus = active.filter((m) => (m.shares_count || 1) >= 3).length;
    const inactive = members.filter((m) => m.status === 'inactive').length;

    const donut: DonutDatum[] = [
      { name: '1 Share', value: oneShare, color: '#1D4ED8' },
      { name: '2 Shares', value: twoShare, color: '#38BDF8' },
      { name: '3+ Shares', value: threePlus, color: '#D6AC62' },
      { name: 'Inactive', value: inactive, color: '#64748B' },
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
      .sort((a, b) => b.Paid - a.Paid)
      .slice(0, 10);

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
        />
      </div>

      <div className="xl:col-span-7 surface-card rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <div>
          <h3 className="text-sm font-bold text-[#F3F6FC]">
            Member Principal Paid vs Pending Balance
          </h3>
          <p className="text-[11px] text-[#9BB0CD]">
            Top 10 contributors compared against cumulative outstanding dues
          </p>
        </div>
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={topMembersBar} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
              <XAxis dataKey="code" tick={{ fontSize: 10, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
              <RechartsTooltip content={<DarkChartTooltip />} />
              <Bar dataKey="Paid" fill="#38BDF8" radius={[5, 5, 0, 0]} maxBarSize={24} />
              <Bar dataKey="Due" fill="#E11D48" radius={[5, 5, 0, 0]} maxBarSize={24} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
};

// 2. AdminMemberProfile Join-Date Equity Donut (non-overlapping gross equity sources)
export const MemberProfileEquityDonut: React.FC<{
  equity: DateGatedMemberEquityResult;
}> = ({ equity }) => {
  const data: DonutDatum[] = [
    { name: 'Principal Deposited', value: Math.max(0, equity.myPrincipalEquity), color: '#1D4ED8' },
    { name: 'Post-Join Fine Pool', value: Math.max(0, equity.myFinePoolDividend), color: '#38BDF8' },
    { name: 'Entry Fee Dividend', value: Math.max(0, equity.myAdmissionFeeDividend), color: '#D6AC62' },
    {
      name: 'Interest & Project Gain',
      value: Math.max(0, equity.myInterestDividend + equity.myProjectPLShare),
      color: '#10B981',
    },
  ].filter((d) => d.value > 0);

  if (data.length === 0) {
    data.push({ name: 'Principal Deposited', value: Math.max(1, equity.myPrincipalEquity), color: '#1D4ED8' });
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
}> = ({ selectedMonth, selectedYear, dues }) => {
  const { statusDonut, channelBar } = useMemo(() => {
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
      { name: 'Settled (Paid)', value: paid, color: '#10B981' },
      { name: 'Partial', value: partial, color: '#D6AC62' },
      { name: 'Unpaid', value: unpaid, color: '#E11D48' },
    ];

    const bars = Array.from(methodTotals.entries()).map(([method, Amount]) => ({
      method,
      Amount,
    }));

    return { statusDonut: donut, channelBar: bars };
  }, [dues]);

  return (
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <div className="xl:col-span-5 min-w-0">
        <InteractiveDonutCard
          title={`${getMonthName(selectedMonth)} ${selectedYear} Status Split`}
          subtitle="Member settlement ratio for selected cycle"
          centerLabel="Members"
          centerValue={String(dues.length)}
          data={statusDonut}
          currency={false}
        />
      </div>

      <div className="xl:col-span-7 surface-card rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <div>
          <h3 className="text-sm font-bold text-[#F3F6FC]">
            Collection by Payment Gateway ({getMonthName(selectedMonth)})
          </h3>
          <p className="text-[11px] text-[#9BB0CD]">
            Total principal &amp; fine collected via bKash, Nagad, Rocket, Bank &amp; Cash
          </p>
        </div>
        {channelBar.length === 0 ? (
          <div className="h-44 flex items-center justify-center text-xs text-[#9BB0CD]">
            No settled collections recorded for this cycle yet
          </div>
        ) : (
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={channelBar} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                <XAxis dataKey="method" tick={{ fontSize: 11, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
                <RechartsTooltip content={<DarkChartTooltip />} />
                <Bar dataKey="Amount" fill="#1D4ED8" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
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
}> = ({ totalCollected, totalPending, totalWaivedCount, memberFineRows }) => {
  const donutData: DonutDatum[] = [
    { name: 'Collected Pool', value: totalCollected, color: '#D6AC62' },
    { name: 'Pending Fine', value: totalPending, color: '#E11D48' },
    { name: 'Waived Cycles', value: totalWaivedCount * 50, color: '#38BDF8' },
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
        />
      </div>

      <div className="xl:col-span-7 surface-card rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <div>
          <h3 className="text-sm font-bold text-[#F3F6FC]">
            Member Fine Exposure (Top 10)
          </h3>
          <p className="text-[11px] text-[#9BB0CD]">
            Paid vs outstanding late fees per member (redistributed proportionally by share cohort)
          </p>
        </div>
        {memberFineRows.length === 0 ? (
          <div className="h-44 flex items-center justify-center text-xs text-[#9BB0CD]">
            No late fines recorded across active members
          </div>
        ) : (
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={memberFineRows.slice(0, 10)} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 10, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
                <RechartsTooltip content={<DarkChartTooltip />} />
                <Bar dataKey="Paid" fill="#D6AC62" radius={[5, 5, 0, 0]} maxBarSize={24} />
                <Bar dataKey="Pending" fill="#E11D48" radius={[5, 5, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
};

// 5. AdminPaymentHistory Charts
export const PaymentHistoryCharts: React.FC<{
  dues: MonthlyDue[];
}> = ({ dues }) => {
  const { channelDonut, periodTrendBar } = useMemo(() => {
    const channelMap = new Map<string, number>();
    const monthMap = new Map<string, { label: string; Principal: number; Fine: number }>();

    dues.forEach((d) => {
      const bd = calculateDueBreakdown(d, d.member?.shares_count);
      if (bd.totalPaid > 0) {
        const method = resolvePaymentMethod(d);
        channelMap.set(method, (channelMap.get(method) || 0) + bd.totalPaid);

        const sortKey = `${d.year}-${String(d.month).padStart(2, '0')}`;
        const cur = monthMap.get(sortKey) || {
          label: `${getMonthName(d.month).slice(0, 3)} ${String(d.year).slice(-2)}`,
          Principal: 0,
          Fine: 0,
        };
        cur.Principal += bd.principalPaid;
        cur.Fine += bd.finePaid;
        monthMap.set(sortKey, cur);
      }
    });

    const palette = ['#1D4ED8', '#38BDF8', '#D6AC62', '#10B981', '#8B5CF6'];
    const donut: DonutDatum[] = Array.from(channelMap.entries()).map(([name, value], i) => ({
      name,
      value,
      color: palette[i % palette.length],
    }));

    const bars = Array.from(monthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([, v]) => v);

    return { channelDonut: donut, periodTrendBar: bars };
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
        />
      </div>

      <div className="xl:col-span-7 surface-card rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <div>
          <h3 className="text-sm font-bold text-[#F3F6FC]">
            Ledger Collection Timeline
          </h3>
          <p className="text-[11px] text-[#9BB0CD]">
            Principal vs late fines settled across the latest 12 billing periods
          </p>
        </div>
        {periodTrendBar.length === 0 ? (
          <div className="h-44 flex items-center justify-center text-xs text-[#9BB0CD]">
            No paid entries match current filters
          </div>
        ) : (
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={periodTrendBar} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
                <RechartsTooltip content={<DarkChartTooltip />} />
                <Bar dataKey="Principal" stackId="a" fill="#1D4ED8" radius={[0, 0, 0, 0]} maxBarSize={28} />
                <Bar dataKey="Fine" stackId="a" fill="#D6AC62" radius={[5, 5, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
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
}> = ({
  currentBankBalance,
  cashInHandBalance,
  totalBankDeposited,
  totalBankInterest,
  totalBankCharges,
  totalClubExpenses,
  bankDeposits,
  clubExpenses,
}) => {
  const liquidityDonut: DonutDatum[] = [
    { name: 'Sonali Bank Cash', value: Math.max(0, currentBankBalance), color: '#1D4ED8' },
    { name: 'Cash in Hand', value: Math.max(0, cashInHandBalance), color: '#D6AC62' },
    { name: 'Bank Charges + Club Exp', value: Math.max(0, totalBankCharges + totalClubExpenses), color: '#E11D48' },
    { name: 'Interest Earned', value: Math.max(0, totalBankInterest), color: '#10B981' },
  ];

  const monthlyFlowBars = useMemo(() => {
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
      .slice(-10)
      .map(([, v]) => v);
  }, [bankDeposits, clubExpenses]);

  return (
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <div className="xl:col-span-5 min-w-0">
        <InteractiveDonutCard
          title="Treasury Reserve Split"
          subtitle={`Deposited: ${formatBDT(totalBankDeposited)}`}
          centerLabel="Bank Cash"
          centerValue={formatBDT(currentBankBalance)}
          data={liquidityDonut}
          currency
        />
      </div>

      <div className="xl:col-span-7 surface-card rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <div>
          <h3 className="text-sm font-bold text-[#F3F6FC]">
            Monthly Bank Credits vs Club Outflows
          </h3>
          <p className="text-[11px] text-[#9BB0CD]">
            Deposits &amp; interest against charges, withdrawals &amp; operational expenses
          </p>
        </div>
        {monthlyFlowBars.length === 0 ? (
          <div className="h-44 flex items-center justify-center text-xs text-[#9BB0CD]">
            Add a bank transaction or club expense to render flow history
          </div>
        ) : (
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyFlowBars} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
                <RechartsTooltip content={<DarkChartTooltip />} />
                <Bar dataKey="Credits" fill="#38BDF8" radius={[5, 5, 0, 0]} maxBarSize={26} />
                <Bar dataKey="Outflows" fill="#E11D48" radius={[5, 5, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
};

// 7. AdminProjects Charts
export const ProjectsAnalyticsCharts: React.FC<{
  projects: ClubProject[];
}> = ({ projects }) => {
  const { categoryDonut, performanceBar, totalInvested } = useMemo(() => {
    const catTotals = new Map<string, number>();
    let invested = 0;

    const bars = projects.slice(0, 10).map((p) => {
      const m = getProjectNetProfitLoss(p);
      invested += m.totalCost;
      const catLabel = PROJECT_CATEGORY_META[p.category]?.label || p.category;
      catTotals.set(catLabel, (catTotals.get(catLabel) || 0) + m.totalCost);
      return {
        name: p.name.length > 13 ? `${p.name.slice(0, 13)}…` : p.name,
        Cost: m.totalCost,
        Return: m.saleAmount,
      };
    });

    const palette = ['#D6AC62', '#1D4ED8', '#10B981', '#38BDF8', '#E11D48', '#8B5CF6'];
    const donut: DonutDatum[] = Array.from(catTotals.entries()).map(([name, value], idx) => ({
      name,
      value,
      color: palette[idx % palette.length],
    }));

    return { categoryDonut: donut, performanceBar: bars, totalInvested: invested };
  }, [projects]);

  return (
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <div className="xl:col-span-5 min-w-0">
        <InteractiveDonutCard
          title="Investment by Sector"
          subtitle="Capital deployed across project categories"
          centerLabel="Invested"
          centerValue={formatBDT(totalInvested)}
          data={categoryDonut}
          currency
        />
      </div>

      <div className="xl:col-span-7 surface-card rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <div>
          <h3 className="text-sm font-bold text-[#F3F6FC]">
            Project Total Cost vs Sale Proceeds
          </h3>
          <p className="text-[11px] text-[#9BB0CD]">
            All investments, extra costs, and realized returns per asset
          </p>
        </div>
        {performanceBar.length === 0 ? (
          <div className="h-44 flex items-center justify-center text-xs text-[#9BB0CD]">
            No projects created yet
          </div>
        ) : (
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={performanceBar} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
                <RechartsTooltip content={<DarkChartTooltip />} />
                <Bar dataKey="Cost" fill="#D6AC62" radius={[5, 5, 0, 0]} maxBarSize={26} />
                <Bar dataKey="Return" fill="#10B981" radius={[5, 5, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
};

// 8. AdminReports Charts
export const ReportsAnalyticsCharts: React.FC<{
  selectedYear: number;
  monthSummaries: MonthSummary[];
  totalCollected: number;
  totalOutstanding: number;
}> = ({ selectedYear, monthSummaries, totalCollected, totalOutstanding }) => {
  const rateDonut: DonutDatum[] = [
    { name: 'Collected', value: totalCollected, color: '#38BDF8' },
    { name: 'Outstanding', value: totalOutstanding, color: '#E11D48' },
  ];

  const areaData = monthSummaries.map((m) => ({
    month: m.shortLabel,
    Target: m.target,
    Collected: m.collected,
  }));

  const attainment =
    totalCollected + totalOutstanding > 0
      ? Math.round((totalCollected / (totalCollected + totalOutstanding)) * 100)
      : 100;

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
        />
      </div>

      <div className="xl:col-span-7 surface-card rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <div>
          <h3 className="text-sm font-bold text-[#F3F6FC]">
            FY {selectedYear} Target vs Collected Curve
          </h3>
          <p className="text-[11px] text-[#9BB0CD]">
            12-month billing target trajectory compared with verified payments
          </p>
        </div>
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={areaData} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="reportCollectedGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#38BDF8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
              <RechartsTooltip content={<DarkChartTooltip />} />
              <Area type="monotone" dataKey="Target" stroke="#D6AC62" fill="none" strokeDasharray="4 4" strokeWidth={2} />
              <Area type="monotone" dataKey="Collected" stroke="#38BDF8" fill="url(#reportCollectedGrad)" strokeWidth={2.5} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
};

// 9. AdminNotices Charts
export const NoticesAnalyticsCharts: React.FC<{
  announcements: ClubAnnouncement[];
  settledCount: number;
  unpaidCount: number;
}> = ({ announcements, settledCount, unpaidCount }) => {
  const categoryDonut = useMemo<DonutDatum[]>(() => {
    const counts = { general: 0, finance: 0, event: 0, urgent: 0 };
    announcements.forEach((a) => {
      counts[a.category] = (counts[a.category] || 0) + 1;
    });
    return [
      { name: 'General', value: counts.general, color: '#1D4ED8' },
      { name: 'Finance', value: counts.finance, color: '#D6AC62' },
      { name: 'Event', value: counts.event, color: '#38BDF8' },
      { name: 'Urgent', value: counts.urgent, color: '#E11D48' },
    ];
  }, [announcements]);

  const dispatchData = [
    { group: 'Settled Members', Count: settledCount },
    { group: 'Unpaid / Reminder Target', Count: unpaidCount },
  ];

  return (
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <div className="xl:col-span-5 min-w-0">
        <InteractiveDonutCard
          title="Announcement Categories"
          subtitle="Published club bulletins by priority category"
          centerLabel="Bulletins"
          centerValue={String(announcements.length)}
          data={categoryDonut}
          currency={false}
        />
      </div>

      <div className="xl:col-span-7 surface-card rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <div>
          <h3 className="text-sm font-bold text-[#F3F6FC]">
            Member Billing Readiness for Dispatch
          </h3>
          <p className="text-[11px] text-[#9BB0CD]">
            Settled members vs unpaid reminder recipients in current collection target
          </p>
        </div>
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dispatchData} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
              <XAxis dataKey="group" tick={{ fontSize: 11, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
              <RechartsTooltip content={<DarkChartTooltip currency={false} />} />
              <Bar dataKey="Count" fill="#38BDF8" radius={[6, 6, 0, 0]} maxBarSize={48} />
            </BarChart>
          </ResponsiveContainer>
        </div>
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
}> = ({ membersCount, duesCount, bankCount, expensesCount, projectsCount }) => {
  const footprintDonut: DonutDatum[] = [
    { name: 'Monthly Dues Rows', value: duesCount, color: '#1D4ED8' },
    { name: 'Members', value: membersCount, color: '#38BDF8' },
    { name: 'Bank Entries', value: bankCount, color: '#10B981' },
    { name: 'Expenses & Projects', value: expensesCount + projectsCount, color: '#D6AC62' },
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
        />
      </div>

      <div className="xl:col-span-7 surface-card rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <div>
          <h3 className="text-sm font-bold text-[#F3F6FC]">
            Database Module Distribution
          </h3>
          <p className="text-[11px] text-[#9BB0CD]">
            Record density by club accounting table
          </p>
        </div>
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barData} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
              <XAxis dataKey="table" tick={{ fontSize: 10, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#9BB0CD' }} axisLine={false} tickLine={false} />
              <RechartsTooltip content={<DarkChartTooltip currency={false} />} />
              <Bar dataKey="Records" fill="#D6AC62" radius={[6, 6, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
};
