import React from 'react';
import { PublicClubHighlights } from '../types';
import { formatBDT } from '../utils/formatters';
import { DashboardClock } from './DashboardClock';
import { AnimatedNumber } from './ui/MotionPrimitives';
import { SpotCard } from './admin/analytics/AnalyticsPrimitives';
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
  const activeInv = highlights.activeProjectsCapital ?? 0;
  const projPL = highlights.realizedProjectNetPL ?? 0;

  return (
    <section
      aria-label="Live Clock, Club Total Fund, and Top Contributor"
      className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3.5 sm:gap-4 items-stretch"
    >
      {/* 1st Slot: Live Watch & Local Area Weather (preserved as designed) */}
      <div className="md:col-span-2 xl:col-span-5 min-w-0">
        <DashboardClock className="h-full xl:w-full justify-between" />
      </div>

      {/* 2nd Slot: Club Available Fund vs Members Collected */}
      <SpotCard className="md:col-span-1 xl:col-span-3 rounded-2xl px-4 sm:px-5 py-4 flex flex-col justify-between gap-2.5 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#9AA4B2] truncate">
            ক্লাব অবশিষ্ট তহবিল
          </span>
          <div className="w-8 h-8 rounded-lg bg-[#3DD6C6]/12 border border-[#3DD6C6]/25 text-[#3DD6C6] flex items-center justify-center shrink-0">
            <Landmark className="w-4 h-4" />
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xl sm:text-[1.55rem] font-bold font-mono tabular-nums tracking-tight text-[#EDEFF3] leading-tight truncate">
            <AnimatedNumber value={Math.round(highlights.netClubAvailableBalance || 0)} formatter={formatBDT} />
          </div>
          <div className="pt-2 border-t border-[#2A2F3A] flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs font-mono tabular-nums">
            <span className="text-[#9AA4B2] truncate">
              Collected:{' '}
              <strong className="text-[#EDEFF3]">{formatBDT(highlights.totalCollected)}</strong>
            </span>
            <span
              className={`truncate ${
                projPL > 0
                  ? 'text-[#3FB984]'
                  : projPL < 0
                    ? 'text-[#F06A6A]'
                    : 'text-[#D6AC62]'
              }`}
            >
              Exp: -{formatBDT(highlights.totalClubExpenses + highlights.totalBankCharges)}
              {activeInv > 0
                ? ` · Inv: ${formatBDT(activeInv)}`
                : projPL !== 0
                  ? ` · P&L: ${projPL > 0 ? '+' : ''}${formatBDT(projPL)}`
                  : ''}
            </span>
          </div>
        </div>
      </SpotCard>

      {/* 3rd Slot: #1 Top Contributor */}
      <SpotCard className="md:col-span-1 xl:col-span-4 rounded-2xl px-4 sm:px-5 py-4 flex flex-col justify-between gap-2.5 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#D6AC62] truncate">
            #1 Top Contributor
          </span>
          <div className="w-8 h-8 rounded-lg bg-[#D6AC62]/15 border border-[#D6AC62]/30 text-[#D6AC62] flex items-center justify-center shrink-0">
            <Trophy className="w-4 h-4" />
          </div>
        </div>

        {topLeader ? (
          <div className="flex items-center justify-between gap-3 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full overflow-hidden ring-2 ring-[#D6AC62]/75 bg-[#1F232C] text-[#D6AC62] flex items-center justify-center font-bold text-xs shrink-0">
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
                  <span className="text-sm font-bold text-[#EDEFF3] truncate">
                    {topLeader.full_name}
                  </span>
                  {isSelf && (
                    <span className="text-xs font-mono font-semibold text-[#5B8DEF] shrink-0">
                      (You)
                    </span>
                  )}
                </div>
                <p className="text-xs font-mono text-[#9AA4B2] truncate">
                  {topLeader.member_code} · {topLeader.paid_months} mos
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-[#3DD6C6] block leading-tight">
                <AnimatedNumber value={Math.round(topLeader.total_paid || 0)} formatter={formatBDT} />
              </span>
              <span className="text-xs font-mono text-[#9AA4B2] block">
                Top Paid
              </span>
            </div>
          </div>
        ) : (
          <div className="text-xs text-[#9AA4B2] py-1">
            Top contributor data syncing...
          </div>
        )}
      </SpotCard>
    </section>
  );
};
