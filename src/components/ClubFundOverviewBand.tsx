import React from 'react';
import { PublicClubHighlights } from '../types';
import { formatBDT } from '../utils/formatters';
import { DashboardClock } from './DashboardClock';
import { Landmark, Trophy } from 'lucide-react';

interface ClubFundOverviewBandProps {
  highlights: PublicClubHighlights;
  currentMemberId?: string | null;
}

export const ClubFundOverviewBand: React.FC<ClubFundOverviewBandProps> = ({
  highlights,
  currentMemberId,
}) => {
  const topLeader = (highlights.topPaymentContributors || [])[0] || null;
  const isSelf = Boolean(currentMemberId && topLeader?.member_id === currentMemberId);

  return (
    <section
      aria-label="Live Clock, Club Total Fund, and Top Contributor"
      className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3.5 sm:gap-4 items-stretch"
    >
      {/* 1st Slot: Live Watch & Local Area Weather */}
      <div className="md:col-span-2 xl:col-span-5 min-w-0">
        <DashboardClock className="h-full xl:w-full justify-between" />
      </div>

      {/* 2nd Slot: Club Available Fund vs Members Collected */}
      <div className="md:col-span-1 xl:col-span-3 surface-card surface-card-hover rounded-2xl px-4 sm:px-5 py-4 flex flex-col justify-between gap-2.5 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4E5E78] dark:text-[#9BB0CD] truncate">
            ক্লাব অবশিষ্ট তহবিল
          </span>
          <div className="w-7 h-7 rounded-lg bg-[#0369A1]/10 dark:bg-[#38BDF8]/15 text-[#0369A1] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
            <Landmark className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-xl sm:text-[1.55rem] font-extrabold font-mono tabular-nums tracking-tight text-[#0F1B33] dark:text-white leading-tight truncate">
            {formatBDT(highlights.netClubAvailableBalance)}
          </div>
          <div className="pt-2 border-t border-[#DFE6F0] dark:border-[#233452] flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums">
            <span className="text-[#4E5E78] dark:text-[#9BB0CD] truncate">
              Collected: <strong className="text-[#0F1B33] dark:text-slate-100">{formatBDT(highlights.totalCollected)}</strong>
            </span>
            {(() => {
              const activeInv = highlights.activeProjectsCapital ?? 0;
              const projPL = highlights.realizedProjectNetPL ?? 0;
              return (
                <span
                  className={`truncate ${
                    projPL > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : projPL < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-[#92600A] dark:text-[#F0C56E]'
                  }`}
                >
                  Exp: -{formatBDT(highlights.totalClubExpenses + highlights.totalBankCharges)}
                  {activeInv > 0
                    ? ` · Inv: ${formatBDT(activeInv)}`
                    : projPL !== 0
                      ? ` · P&L: ${projPL > 0 ? '+' : ''}${formatBDT(projPL)}`
                      : ''}
                </span>
              );
            })()}
          </div>
        </div>
      </div>

      {/* 3rd Slot: Only #1 Top Contributor */}
      <div className="md:col-span-1 xl:col-span-4 surface-card surface-card-hover rounded-2xl px-4 sm:px-5 py-4 flex flex-col justify-between gap-2.5 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#92600A] dark:text-[#F0C56E] truncate">
            #1 Top Contributor
          </span>
          <div className="w-7 h-7 rounded-lg bg-[#D6AC62]/15 text-[#92600A] dark:text-[#F0C56E] flex items-center justify-center shrink-0">
            <Trophy className="w-3.5 h-3.5" />
          </div>
        </div>

        {topLeader ? (
          <div className="flex items-center justify-between gap-3 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-[#D6AC62]/80 bg-[#0F1B33] text-[#F0C56E] flex items-center justify-center font-bold text-xs shrink-0">
                {topLeader.profile_image_url ? (
                  <img
                    src={topLeader.profile_image_url}
                    alt={topLeader.full_name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>
                    {topLeader.full_name
                      .split(' ')
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase() || '')
                      .join('') || '01'}
                  </span>
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm font-extrabold text-[#0F1B33] dark:text-white truncate">
                    {topLeader.full_name}
                  </span>
                  {isSelf && (
                    <span className="text-[11px] font-mono font-bold text-[#1D4ED8] dark:text-[#60A5FA] shrink-0">
                      (You)
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-mono text-[#4E5E78] dark:text-[#9BB0CD] truncate">
                  {topLeader.member_code} · {topLeader.paid_months} mos
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-[#0369A1] dark:text-[#38BDF8] block leading-tight">
                {formatBDT(topLeader.total_paid)}
              </span>
              <span className="text-[10px] font-mono text-[#4E5E78] dark:text-[#9BB0CD] block">
                Top Paid
              </span>
            </div>
          </div>
        ) : (
          <div className="text-xs text-[#4E5E78] dark:text-[#9BB0CD] py-1">
            Top contributor data syncing...
          </div>
        )}
      </div>
    </section>
  );
};

