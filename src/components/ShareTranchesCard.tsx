import React from 'react';
import { DateGatedMemberEquityResult } from '../utils/fineCalculator';
import { formatBDT, formatDate } from '../utils/formatters';
import {
  CalendarCheck,
  Layers,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  Ban,
  CheckCircle2,
  Landmark,
  Wallet,
} from 'lucide-react';

interface ShareTranchesCardProps {
  equity: DateGatedMemberEquityResult;
  totalShares: number;
  memberStatus: 'active' | 'inactive';
  compact?: boolean;
}

export const ShareTranchesCard: React.FC<ShareTranchesCardProps> = ({
  equity,
  totalShares,
  memberStatus,
  compact = false,
}) => {
  const tranches = equity.shareTranchesSummary || [];
  const initialShares = tranches
    .filter((t) => t.source === 'initial')
    .reduce((sum, t) => sum + t.shares_count, 0);
  const increasedShares = equity.totalIncreasedShares || 0;

  return (
    <section
      aria-label="Share and Name Ownership History"
      className="surface-card rounded-2xl overflow-hidden"
    >
      {/* Top Executive Header */}
      <div
        className={`${
          compact ? 'px-4 py-3.5' : 'px-5 sm:px-6 py-4'
        } border-b border-[#DFE6F0] dark:border-[#233452] bg-[#EFF3F9]/60 dark:bg-[#0F1B33]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
      >
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#1D4ED8]/12 dark:bg-[#1D4ED8]/25 border border-[#1D4ED8]/25 text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-[#0F1B33] dark:text-white tracking-tight">
              Share &amp; Name Ownership History
            </h2>
            <p className="text-[11px] text-[#4E5E78] dark:text-[#9BB0CD]">
              শেয়ার ও নাম বৃদ্ধির তারিখভিত্তিক হিসাব ও প্রকল্প লাভ-লোকসান প্রাপ্যতা
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] border border-[#1D4ED8]/20">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {totalShares} {totalShares > 1 ? 'Total Shares' : 'Share'}
            </span>
          </span>
          {equity.hasShareIncrease && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#D6AC62]/15 text-[#92600A] dark:text-[#F0C56E] border border-[#D6AC62]/30">
              +{increasedShares} Added
            </span>
          )}
        </div>
      </div>

      <div className={`${compact ? 'p-4' : 'p-5 sm:p-6'} space-y-5`}>
        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl bg-[#EFF3F9]/80 dark:bg-[#17243C]/70 border border-[#DFE6F0] dark:border-[#233452] p-3">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#4E5E78] dark:text-[#9BB0CD] block">
              Initial Shares
            </span>
            <span className="font-mono font-extrabold text-base text-[#0F1B33] dark:text-white mt-0.5 block tabular-nums">
              {initialShares > 0 ? initialShares : totalShares - increasedShares}
            </span>
            <span className="text-[10px] font-mono text-[#4E5E78] dark:text-[#9BB0CD] tabular-nums">
              Joined {formatDate(equity.memberJoinDate)}
            </span>
          </div>

          <div className="rounded-xl bg-[#EFF3F9]/80 dark:bg-[#17243C]/70 border border-[#DFE6F0] dark:border-[#233452] p-3">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#4E5E78] dark:text-[#9BB0CD] block">
              Added Shares / Names
            </span>
            <span
              className={`font-mono font-extrabold text-base mt-0.5 block tabular-nums ${
                increasedShares > 0
                  ? 'text-[#92600A] dark:text-[#F0C56E]'
                  : 'text-[#0F1B33] dark:text-white'
              }`}
            >
              +{increasedShares}
            </span>
            <span className="text-[10px] text-[#4E5E78] dark:text-[#9BB0CD]">
              {increasedShares > 0
                ? `${tranches.filter((t) => t.source === 'share_increase').length} increase event(s)`
                : 'No additions yet'}
            </span>
          </div>

          <div className="rounded-xl bg-[#EFF3F9]/80 dark:bg-[#17243C]/70 border border-[#DFE6F0] dark:border-[#233452] p-3">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#4E5E78] dark:text-[#9BB0CD] block">
              Latest Increase Date
            </span>
            <span className="font-mono font-bold text-sm text-[#0F1B33] dark:text-white mt-1 block tabular-nums truncate">
              {equity.latestIncreaseDate ? formatDate(equity.latestIncreaseDate) : '—'}
            </span>
            <span className="text-[10px] text-[#4E5E78] dark:text-[#9BB0CD]">
              {equity.latestIncreaseDate ? 'Cohort cutoff active' : 'Original cohort only'}
            </span>
          </div>

          <div className="rounded-xl bg-[#EFF3F9]/80 dark:bg-[#17243C]/70 border border-[#DFE6F0] dark:border-[#233452] p-3">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#4E5E78] dark:text-[#9BB0CD] block">
              Active Ownership
            </span>
            <span className="font-mono font-extrabold text-base text-[#0369A1] dark:text-[#38BDF8] mt-0.5 block tabular-nums">
              {memberStatus === 'active'
                ? `${Math.round(equity.shareRatio * 1000) / 10}%`
                : 'Inactive'}
            </span>
            <span className="text-[10px] font-mono text-[#4E5E78] dark:text-[#9BB0CD] tabular-nums">
              {memberStatus === 'active'
                ? `${equity.effectiveShares}/${equity.totalActiveShares} club shares`
                : 'No new profit credited'}
            </span>
          </div>
        </div>

        {/* Chronological Tranche Timeline */}
        <div className="relative space-y-3 pl-6 before:content-[''] before:absolute before:left-[9px] before:top-3 before:bottom-3 before:w-0.5 before:bg-[#DFE6F0] dark:before:bg-[#233452]">
          {tranches.map((tranche, idx) => {
            const isIncrease = tranche.source === 'share_increase';
            const increaseNumber = isIncrease
              ? tranches.slice(0, idx + 1).filter((t) => t.source === 'share_increase').length
              : 0;

            return (
              <div
                key={tranche.id}
                className={`relative rounded-xl border p-3.5 sm:p-4 transition-colors ${
                  isIncrease
                    ? 'bg-[#FFFBEB]/60 dark:bg-[#D6AC62]/8 border-[#D6AC62]/40'
                    : 'bg-white dark:bg-[#111B2E] border-[#DFE6F0] dark:border-[#233452]'
                }`}
              >
                {/* Timeline Dot */}
                <span
                  className={`absolute -left-[22px] top-4 w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    isIncrease
                      ? 'bg-[#D6AC62] border-[#FFFBEB] dark:border-[#0B1221]'
                      : 'bg-[#1D4ED8] border-white dark:border-[#0B1221]'
                  }`}
                />

                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-extrabold ${
                          isIncrease
                            ? 'text-[#92600A] dark:text-[#F0C56E]'
                            : 'text-[#0F1B33] dark:text-white'
                        }`}
                      >
                        {isIncrease ? (
                          <UserPlus className="w-3.5 h-3.5" />
                        ) : (
                          <CalendarCheck className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                        )}
                        <span>
                          {isIncrease
                            ? `Name / Share Increase #${increaseNumber}`
                            : 'Initial Membership Join'}
                        </span>
                      </span>

                      <span
                        className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-md ${
                          isIncrease
                            ? 'bg-[#D6AC62]/20 text-[#92600A] dark:text-[#F0C56E]'
                            : 'bg-[#1D4ED8]/12 text-[#1D4ED8] dark:text-[#60A5FA]'
                        }`}
                      >
                        {isIncrease ? `+${tranche.shares_count}` : tranche.shares_count}{' '}
                        {tranche.shares_count > 1 ? 'Shares' : 'Share'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#4E5E78] dark:text-[#9BB0CD]">
                      <span className="font-mono font-semibold text-[#0F1B33] dark:text-slate-200 tabular-nums">
                        Effective: {formatDate(tranche.effective_date)}
                      </span>

                      {isIncrease && (
                        <>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            {tranche.payment_destination === 'bank' ? (
                              <Landmark className="w-3 h-3 text-[#38BDF8]" />
                            ) : (
                              <Wallet className="w-3 h-3 text-[#D6AC62]" />
                            )}
                            {tranche.fee_amount && tranche.fee_amount > 0
                              ? `Fee: ${formatBDT(tranche.fee_amount)} (${
                                  tranche.payment_destination === 'bank' ? 'Bank' : 'Cash'
                                })`
                              : 'Fee Waived (৳0)'}
                          </span>
                        </>
                      )}
                    </div>

                    {tranche.notes && (
                      <p className="text-[11px] text-[#4E5E78] dark:text-slate-300 pt-0.5">
                        {tranche.notes}
                      </p>
                    )}
                  </div>

                  {/* Cohort Project Eligibility Badges */}
                  <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-1.5 shrink-0 text-[11px] font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 font-semibold">
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                      <span>{tranche.eligibleProjectsCount} eligible project(s)</span>
                    </span>

                    {tranche.excludedProjectsCount > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-700 dark:text-rose-400 font-semibold">
                        <Ban className="w-3 h-3 shrink-0" />
                        <span>
                          {tranche.excludedProjectsCount} prior project(s) excluded
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] text-[#4E5E78] dark:text-[#9BB0CD]">
                        <TrendingUp className="w-3 h-3" />
                        <span>Full project history included</span>
                      </span>
                    )}
                  </div>
                </div>

                {tranche.excludedProjectsCount > 0 && (
                  <div className="mt-2.5 pt-2.5 border-t border-dashed border-[#D6AC62]/35 dark:border-[#233452] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4E5E78] dark:text-[#9BB0CD]">
                    <span>
                      Projects started before <strong className="font-mono text-[#0F1B33] dark:text-slate-200">{formatDate(tranche.effective_date)}</strong> carry <strong className="text-rose-600 dark:text-rose-400">zero profit or loss</strong> for {isIncrease ? 'this added share' : 'this tranche'}.
                    </span>
                    <span className="font-mono font-semibold text-[#0F1B33] dark:text-slate-200 tabular-nums">
                      Excluded Cost: {formatBDT(tranche.excludedInvestmentsCost)}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Clean Bengali Policy Note */}
        <div className="rounded-xl bg-[#EFF3F9]/80 dark:bg-[#17243C]/70 border border-[#DFE6F0] dark:border-[#233452] px-3.5 py-2.5 flex items-start gap-2 text-[11px] sm:text-xs text-[#4E5E78] dark:text-slate-300">
          <ShieldCheck className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            নতুন নাম বা শেয়ার যোগ করা হলে, যোগ করার তারিখের আগে শুরু হওয়া কোনো প্রকল্পের লাভ বা লোকসান এবং পূর্ববর্তী ব্যাংক সুদ/খরচ নতুন নামের জন্য প্রযোজ্য হবে না। কেবল যোগদানের তারিখের পরে শুরু হওয়া হিসাবগুলোতে ওই নতুন শেয়ার যুক্ত হবে।
          </p>
        </div>
      </div>
    </section>
  );
};
