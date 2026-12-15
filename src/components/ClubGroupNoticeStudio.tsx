import React, { useEffect, useMemo, useState } from 'react';
import { useClubData } from '../hooks/useClubData';
import { formatBDT, getMonthName } from '../utils/formatters';
import {
  buildGroupPre12thNoticeText,
  buildPost12thArrearsGroupNote,
  buildWhatsAppGroupShareUrl,
  DueReminderScheduleDay,
  getConsolidatedUnpaidMembers,
  getCurrentDhakaCollectionTarget,
  GroupNoticeChannelFormat,
} from '../utils/dueReminderUtils';
import { getDueDeadline, MONTHLY_DEADLINE_DAY } from '../utils/fineCalculator';
import { downloadPost12thDuesPdf } from '../utils/reportPdfGenerator';
import {
  BellRing,
  Check,
  Copy,
  FileDown,
  FileText,
  MessageCircle,
  MessageSquareShare,
  RotateCcw,
  Send,
} from 'lucide-react';

interface ClubGroupNoticeStudioProps {
  selectedMonth: number;
  selectedYear: number;
  canEditAdmin: boolean;
  onOpenIndividualNoticeModal?: () => void;
}

type StudioMode = 'pre_12' | 'post_12';
type Post12DetailMode = 'detailed' | 'compact';

const PRE_12_STAGES: { day: DueReminderScheduleDay; short: string; label: string }[] = [
  { day: 1, short: '1st', label: '1st Notice' },
  { day: 5, short: '5th', label: '2nd Reminder' },
  { day: 10, short: '10th', label: '3rd Urgent' },
  { day: 12, short: '12th', label: 'Final Day' },
];

export const ClubGroupNoticeStudio: React.FC<ClubGroupNoticeStudioProps> = ({
  selectedMonth,
  selectedYear,
  canEditAdmin,
  onOpenIndividualNoticeModal,
}) => {
  const { members, monthlyDues } = useClubData();
  const dhakaNow = useMemo(() => getCurrentDhakaCollectionTarget(), []);

  const [mode, setMode] = useState<StudioMode>(() =>
    dhakaNow.dhakaDay > MONTHLY_DEADLINE_DAY ? 'post_12' : 'pre_12'
  );
  const [milestoneDay, setMilestoneDay] = useState<DueReminderScheduleDay>(
    () => dhakaNow.milestone?.milestoneDay ?? 1
  );
  const [channelFormat, setChannelFormat] = useState<GroupNoticeChannelFormat>('universal');
  const [includeMemberList, setIncludeMemberList] = useState<boolean>(true);
  const [includePreviousMonths, setIncludePreviousMonths] = useState<boolean>(true);
  const [detailMode, setDetailMode] = useState<Post12DetailMode>('detailed');
  const [customNote, setCustomNote] = useState<string>('');
  const [editedText, setEditedText] = useState<string>('');
  const [isCustomEdited, setIsCustomEdited] = useState<boolean>(false);
  const [copiedState, setCopiedState] = useState<'idle' | 'copied' | 'messenger'>('idle');

  const consolidatedTargets = useMemo(
    () =>
      getConsolidatedUnpaidMembers({
        members,
        monthlyDues,
        billingMonth: selectedMonth,
        billingYear: selectedYear,
        includePreviousMonths: mode === 'post_12' ? true : includePreviousMonths,
      }),
    [members, monthlyDues, selectedMonth, selectedYear, mode, includePreviousMonths]
  );

  const summary = useMemo(() => {
    const principal = consolidatedTargets.reduce((s, t) => s + t.grandPrincipalOutstanding, 0);
    const fine = consolidatedTargets.reduce((s, t) => s + t.grandFineOutstanding, 0);
    const total = consolidatedTargets.reduce((s, t) => s + t.grandTotalOutstanding, 0);
    return {
      count: consolidatedTargets.length,
      principal,
      fine,
      total,
    };
  }, [consolidatedTargets]);

  const generatedText = useMemo(() => {
    if (mode === 'pre_12') {
      return buildGroupPre12thNoticeText({
        billingMonth: selectedMonth,
        billingYear: selectedYear,
        milestoneDay,
        targets: consolidatedTargets,
        includeMemberList,
        includePreviousMonths,
        customNote,
        channelFormat,
      });
    }
    return buildPost12thArrearsGroupNote({
      billingMonth: selectedMonth,
      billingYear: selectedYear,
      targets: consolidatedTargets,
      detailMode,
      customNote,
      channelFormat,
    });
  }, [
    mode,
    selectedMonth,
    selectedYear,
    milestoneDay,
    consolidatedTargets,
    includeMemberList,
    includePreviousMonths,
    detailMode,
    customNote,
    channelFormat,
  ]);

  useEffect(() => {
    if (!isCustomEdited) {
      setEditedText(generatedText);
    }
  }, [generatedText, isCustomEdited]);

  const activeDraftText = isCustomEdited ? editedText : generatedText;
  const { deadlineMonth } = getDueDeadline(selectedMonth, selectedYear);
  const deadlineLabel = `${MONTHLY_DEADLINE_DAY} ${getMonthName(deadlineMonth)}`;
  const periodLabel = `${getMonthName(selectedMonth)} ${selectedYear}`;

  const handleCopyText = async (source: 'copied' | 'messenger' = 'copied') => {
    try {
      await navigator.clipboard.writeText(activeDraftText);
      setCopiedState(source);
      setTimeout(() => setCopiedState('idle'), 2400);
    } catch {
      // Clipboard blocked by browser policy
    }
  };

  const handleResetDraft = () => {
    setIsCustomEdited(false);
    setEditedText(generatedText);
  };

  const handleExportDuesPdf = () => {
    downloadPost12thDuesPdf({
      billingMonth: selectedMonth,
      billingYear: selectedYear,
      targets: consolidatedTargets,
    });
  };

  return (
    <section
      id="group-notice-hub"
      className="surface-card rounded-2xl overflow-hidden flex flex-col min-w-0"
    >
      {/* Header & Mode Switcher */}
      <div className="px-5 py-4 border-b border-[#233452] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#1D4ED8]/15 border border-[#60A5FA]/25 text-[#38BDF8] flex items-center justify-center shrink-0">
            <MessageSquareShare className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-[#F3F6FC] truncate">
              Group Broadcast &amp; Arrears Note
            </h2>
            <p className="text-[11px] text-[#9BB0CD] truncate">
              {periodLabel} · Fine-free deadline {deadlineLabel}
            </p>
          </div>
        </div>

        <div className="inline-flex items-center p-1 bg-[#09101D]/80 border border-[#233452] rounded-xl self-start sm:self-auto shrink-0 max-w-full overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              setMode('pre_12');
              setIsCustomEdited(false);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'pre_12'
                ? 'bg-[#1D4ED8] text-white shadow-xs'
                : 'text-[#9BB0CD] hover:text-white'
            }`}
          >
            Pre-12th Group Notices
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('post_12');
              setIsCustomEdited(false);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'post_12'
                ? 'bg-[#1D4ED8] text-white shadow-xs'
                : 'text-[#9BB0CD] hover:text-white'
            }`}
          >
            Post-12th Dues Note
          </button>
        </div>
      </div>

      {/* Hairline-Divided Summary Strip (No Nested Boxes) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#233452] bg-[#0D1726]/55 border-b border-[#233452] text-xs">
        <div className="px-4 py-3">
          <span className="text-[11px] text-[#9BB0CD] block">Unpaid Members</span>
          <span className="text-base font-bold font-mono tabular-nums text-[#F3F6FC] mt-0.5 block">
            {summary.count}
          </span>
        </div>
        <div className="px-4 py-3">
          <span className="text-[11px] text-[#9BB0CD] block">Principal Due</span>
          <span className="text-base font-bold font-mono tabular-nums text-[#38BDF8] mt-0.5 block">
            {formatBDT(summary.principal)}
          </span>
        </div>
        <div className="px-4 py-3">
          <span className="text-[11px] text-[#9BB0CD] block">Accrued Fines</span>
          <span className="text-base font-bold font-mono tabular-nums text-[#F0C56E] mt-0.5 block">
            {formatBDT(summary.fine)}
          </span>
        </div>
        <div className="px-4 py-3">
          <span className="text-[11px] text-[#9BB0CD] block">Total Pending</span>
          <span className="text-base font-bold font-mono tabular-nums text-rose-400 mt-0.5 block">
            {formatBDT(summary.total)}
          </span>
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-4 flex-1 flex flex-col">
        {/* Controls Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {mode === 'pre_12' ? (
            <div className="flex flex-wrap items-center gap-1 bg-[#0D1726]/80 border border-[#233452] rounded-xl p-1 max-w-full overflow-x-auto">
              {PRE_12_STAGES.map((stage) => {
                const isActive = milestoneDay === stage.day;
                return (
                  <button
                    key={stage.day}
                    type="button"
                    onClick={() => {
                      setMilestoneDay(stage.day);
                      setIsCustomEdited(false);
                    }}
                    className={`min-h-[34px] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-[#17243C] text-[#38BDF8] border border-[#38BDF8]/35'
                        : 'text-[#9BB0CD] hover:text-white'
                    }`}
                  >
                    {stage.short} · {stage.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 max-w-full">
              <div className="inline-flex items-center p-1 bg-[#0D1726]/80 border border-[#233452] rounded-xl max-w-full overflow-x-auto">
                <button
                  type="button"
                  onClick={() => {
                    setDetailMode('detailed');
                    setIsCustomEdited(false);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    detailMode === 'detailed'
                      ? 'bg-[#17243C] text-[#38BDF8] border border-[#38BDF8]/35'
                      : 'text-[#9BB0CD] hover:text-white'
                  }`}
                >
                  Detailed (Months + Fine)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDetailMode('compact');
                    setIsCustomEdited(false);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    detailMode === 'compact'
                      ? 'bg-[#17243C] text-[#38BDF8] border border-[#38BDF8]/35'
                      : 'text-[#9BB0CD] hover:text-white'
                  }`}
                >
                  Compact List
                </button>
              </div>

              <button
                type="button"
                onClick={handleExportDuesPdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#F0C56E] bg-[#17243C] hover:bg-[#1E314A] border border-[#D6AC62]/30 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Export Dues PDF</span>
              </button>
            </div>
          )}

          {/* Format Switch */}
          <div className="inline-flex items-center p-1 bg-[#0D1726]/80 border border-[#233452] rounded-xl self-start md:self-auto shrink-0">
            <button
              type="button"
              onClick={() => {
                setChannelFormat('universal');
                setIsCustomEdited(false);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                channelFormat === 'universal'
                  ? 'bg-[#17243C] text-white border border-[#233452]'
                  : 'text-[#9BB0CD] hover:text-white'
              }`}
            >
              Messenger Clean
            </button>
            <button
              type="button"
              onClick={() => {
                setChannelFormat('whatsapp');
                setIsCustomEdited(false);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                channelFormat === 'whatsapp'
                  ? 'bg-[#17243C] text-emerald-300 border border-emerald-500/30'
                  : 'text-[#9BB0CD] hover:text-white'
              }`}
            >
              WhatsApp *Bold*
            </button>
          </div>
        </div>

        {/* Options & Treasurer Note */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          {mode === 'pre_12' && (
            <div className="lg:col-span-6 flex flex-wrap items-center gap-4 text-xs text-[#9BB0CD]">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none hover:text-white">
                <input
                  type="checkbox"
                  checked={includeMemberList}
                  onChange={(e) => {
                    setIncludeMemberList(e.target.checked);
                    setIsCustomEdited(false);
                  }}
                  className="w-3.5 h-3.5 rounded border-[#334155] bg-[#17243C] text-[#1D4ED8] focus:ring-[#1D4ED8] cursor-pointer"
                />
                <span>Include pending names</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none hover:text-white">
                <input
                  type="checkbox"
                  checked={includePreviousMonths}
                  onChange={(e) => {
                    setIncludePreviousMonths(e.target.checked);
                    setIsCustomEdited(false);
                  }}
                  className="w-3.5 h-3.5 rounded border-[#334155] bg-[#17243C] text-[#1D4ED8] focus:ring-[#1D4ED8] cursor-pointer"
                />
                <span>Include prior arrears &amp; fines</span>
              </label>
            </div>
          )}

          <div className={mode === 'pre_12' ? 'lg:col-span-6' : 'lg:col-span-12'}>
            <input
              type="text"
              value={customNote}
              onChange={(e) => {
                setCustomNote(e.target.value);
                setIsCustomEdited(false);
              }}
              maxLength={240}
              placeholder="Optional Treasurer note (e.g. bKash, Nagad, Rocket or Sonali Bank slip instructions)..."
              className="w-full px-3 py-2 text-xs bg-[#09101D]/80 border border-[#233452] rounded-xl text-[#F3F6FC] placeholder:text-[#9BB0CD]/60 focus:outline-hidden focus:border-[#1D4ED8]"
            />
          </div>
        </div>

        {/* Editable Message Canvas */}
        <div className="space-y-1.5 flex-1 flex flex-col">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#9BB0CD]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <FileText className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>
                {mode === 'pre_12'
                  ? `Scheduled ${
                      PRE_12_STAGES.find((s) => s.day === milestoneDay)?.label
                    } Group Draft`
                  : 'Post-12th Member Arrears & Fine Summary Draft'}
              </span>
              {isCustomEdited && (
                <span className="text-[#F0C56E] font-semibold">· Edited</span>
              )}
            </span>

            <div className="flex items-center gap-3">
              {isCustomEdited && (
                <button
                  type="button"
                  onClick={handleResetDraft}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#60A5FA] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
              <span className="font-mono tabular-nums">{activeDraftText.length} chars</span>
            </div>
          </div>

          <textarea
            rows={10}
            value={activeDraftText}
            onChange={(e) => {
              setEditedText(e.target.value);
              setIsCustomEdited(true);
            }}
            aria-label="Club Group Notice Draft"
            className="w-full flex-1 min-h-[240px] p-3.5 text-xs leading-relaxed bg-[#09101D]/85 border border-[#233452] rounded-xl text-slate-100 focus:outline-hidden focus:border-[#38BDF8] font-sans resize-y"
          />
        </div>

        {/* Share & Dispatch Actions */}
        <div className="pt-3 border-t border-[#233452] flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopyText('copied')}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[#F3F6FC] bg-[#17243C] hover:bg-[#1E314A] border border-[#233452] rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 flex-1 sm:flex-initial"
            >
              {copiedState === 'copied' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Copy Note</span>
                </>
              )}
            </button>

            <a
              href="https://www.messenger.com/"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => handleCopyText('messenger')}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors whitespace-nowrap shrink-0 flex-1 sm:flex-initial"
              title="Copies notice text to clipboard and opens Messenger"
            >
              {copiedState === 'messenger' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Copied · Paste in Messenger</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Copy &amp; Open Messenger</span>
                </>
              )}
            </a>

            <a
              href={buildWhatsAppGroupShareUrl(activeDraftText)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-bold text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 rounded-xl transition-colors whitespace-nowrap shrink-0 w-full sm:w-auto"
              title="Opens WhatsApp to select your Bondhon 2017 group"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Share to WhatsApp</span>
            </a>
          </div>

          {canEditAdmin && onOpenIndividualNoticeModal && (
            <button
              type="button"
              onClick={onOpenIndividualNoticeModal}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-semibold text-[#F0C56E] hover:bg-[#17243C] border border-[#D6AC62]/30 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 w-full sm:w-auto"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Send Individual Notices</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
