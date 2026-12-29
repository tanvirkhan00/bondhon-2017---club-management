import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useClubData } from '../../hooks/useClubData';
import { computeClubPoolUnitEconomics } from '../../utils/fineCalculator';
import {
  ClubEquityAndPoolPie,
  HistoryPieAnalyticsRow,
  PaymentChannelDonut,
} from '../../components/DashboardCharts';
import { DashboardLeaderboard } from '../../components/DashboardLeaderboard';
import { PageTransition } from '../../components/ui/MotionPrimitives';
import { BarChart3, Trophy, ArrowRight } from 'lucide-react';

export const AdminAnalytics: React.FC = () => {
  const {
    members,
    monthlyDues,
    selectedMonth,
    selectedYear,
    totalClubPrincipalCollected,
    totalClubFineCollected,
    totalAdmissionFees,
    totalBankInterest,
    totalBankCharges,
    totalClubExpenses,
    activeProjectsCapital,
    realizedProjectNetPL,
    netClubAvailableBalance,
    currentBankBalance,
    cashInHandBalance,
    pendingBankDeposit,
  } = useClubData();

  const yearlyMemberCollections = useMemo(() => {
    const byYear = new Map<number, { principal: number; fine: number; total: number }>();
    monthlyDues.forEach((d) => {
      const principal = Number(d.amount_paid || 0);
      const fine = Number(d.fine_paid || 0);
      if (principal <= 0 && fine <= 0) return;
      const cur = byYear.get(d.year) || { principal: 0, fine: 0, total: 0 };
      cur.principal += principal;
      cur.fine += fine;
      cur.total += principal + fine;
      byYear.set(d.year, cur);
    });
    return Array.from(byYear.entries())
      .sort(([a], [b]) => a - b)
      .map(([year, vals]) => ({ year, ...vals }));
  }, [monthlyDues]);

  const totalActiveShares = useMemo(
    () =>
      Math.max(
        1,
        members
          .filter((m) => m.status === 'active')
          .reduce((sum, m) => sum + (m.shares_count || 1), 0)
      ),
    [members]
  );

  const unitEconomics = useMemo(
    () =>
      computeClubPoolUnitEconomics({
        totalActiveShares,
        totalActiveMembers: members.filter((m) => m.status === 'active').length,
        totalPrincipalCollected: totalClubPrincipalCollected,
        totalFineCollected: totalClubFineCollected,
        totalAdmissionFees,
        totalBankInterest,
        totalClubExpenses,
        totalBankCharges,
        realizedProjectNetPL,
        activeProjectsCapital,
        netClubAvailableBalance,
      }),
    [
      totalActiveShares,
      members,
      totalClubPrincipalCollected,
      totalClubFineCollected,
      totalAdmissionFees,
      totalBankInterest,
      totalClubExpenses,
      totalBankCharges,
      realizedProjectNetPL,
      activeProjectsCapital,
      netClubAvailableBalance,
    ]
  );

  return (
    <PageTransition className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#233452]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F3F6FC] flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-[#F0C56E]" />
            <span>Standings &amp; Analytics</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#9BB0CD] mt-0.5">
            Member standings (Max Joma, Max Due, Max Jorimana), channel mix &amp; per-share equity ledger
          </p>
        </div>

        <Link
          to="/admin/reports"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#60A5FA] bg-[#111B2E] hover:bg-[#17243C] border border-[#233452] rounded-xl transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>Export Official PDF Reports</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Leaderboards (Max Joma, Max Due, Max Jorimana, Max Jorimana Due) */}
      <DashboardLeaderboard members={members} monthlyDues={monthlyDues} />

      {/* Enterprise Channel & Unit Economics Pie Analytics */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <PaymentChannelDonut
          monthlyDues={monthlyDues}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
        />

        <ClubEquityAndPoolPie
          unitEconomics={unitEconomics}
          totalPrincipalCollected={totalClubPrincipalCollected}
          totalFineCollected={totalClubFineCollected}
          totalBankInterest={totalBankInterest}
          totalClubExpenses={totalClubExpenses}
          totalBankCharges={totalBankCharges}
          activeProjectsCapital={activeProjectsCapital}
          realizedProjectNetPL={realizedProjectNetPL}
          currentBankBalance={currentBankBalance}
          cashInHandBalance={cashInHandBalance}
        />
      </section>

      {/* Historical Treasury & Revenue Mix Donuts */}
      <HistoryPieAnalyticsRow
        currentBankBalance={currentBankBalance}
        cashInHandBalance={pendingBankDeposit}
        totalClubExpenses={totalClubExpenses}
        totalBankCharges={totalBankCharges}
        activeProjectsCapital={activeProjectsCapital}
        totalClubPrincipalCollected={totalClubPrincipalCollected}
        totalClubFineCollected={totalClubFineCollected}
        totalBankInterest={totalBankInterest}
        realizedProjectNetPL={realizedProjectNetPL}
        yearlyCollections={yearlyMemberCollections}
      />
    </PageTransition>
  );
};
