import React, { useEffect, useMemo, useState } from 'react';
import { Modal } from './ui/Modal';
import { useClubData } from '../hooks/useClubData';
import { FISCAL_YEARS, formatBDT, getMonthName, MONTH_NAMES } from '../utils/formatters';
import {
  buildConsolidatedDueReminderCopy,
  buildGmailComposeBccUrl,
  buildMailtoBccForUnpaid,
  buildNoticeTextAndSubject,
  buildWhatsAppDueReminderUrl,
  DUE_REMINDER_SCHEDULE_DAYS,
  DueReminderScheduleDay,
  getConsolidatedUnpaidMembers,
  getCurrentDhakaCollectionTarget,
  getMilestonePresetByDay,
} from '../utils/dueReminderUtils';
import { getDueDeadline, MONTHLY_DEADLINE_DAY } from '../utils/fineCalculator';
import {
  AlertTriangle,
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Layers,
  Mail,
  MessageCircle,
  Search,
  Send,
} from 'lucide-react';

interface SendDueReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMonth?: number;
  initialYear?: number;
}

type ArrearsFilter = 'all' | 'multi_month' | 'current_only' | 'partial';

const STAGE_OPTIONS: {
  id: 'general' | DueReminderScheduleDay;
  label: string;
  hint: string;
}[] = [
  { id: 1, label: '1st · 1st', hint: 'Opening notice' },
  { id: 5, label: '2nd · 5th', hint: 'Mid-window reminder' },
  { id: 10, label: '3rd · 10th', hint: '2 days left' },
  { id: 12, label: 'Final · 12th', hint: 'Deadline day' },
  { id: 'general', label: 'General', hint: 'Standard due note' },
];

export const SendDueReminderModal: React.FC<SendDueReminderModalProps> = ({
  isOpen,
  onClose,
  initialMonth,
  initialYear,
}) => {
  const { members, monthlyDues, sendUnpaidDueReminders } = useClubData();
  const dhakaTarget = useMemo(() => getCurrentDhakaCollectionTarget(), []);

  const [targetMonth, setTargetMonth] = useState<number>(
    initialMonth ?? dhakaTarget.billingMonth
  );
  const [targetYear, setTargetYear] = useState<number>(
    initialYear ?? dhakaTarget.billingYear
  );
  const [includePreviousMonths, setIncludePreviousMonths] = useState<boolean>(true);
  const [selectedStage, setSelectedStage] = useState<'general' | DueReminderScheduleDay>(
    dhakaTarget.milestone?.milestoneDay ?? 'general'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ArrearsFilter>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [whatsappSentIds, setWhatsappSentIds] = useState<Set<string>>(new Set());
  const [copiedMemberId, setCopiedMemberId] = useState<string | null>(null);
  const [customNote, setCustomNote] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const [copiedEmails, setCopiedEmails] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  const unpaidTargets = useMemo(
    () =>
      getConsolidatedUnpaidMembers({
        members,
        monthlyDues,
        billingMonth: targetMonth,
        billingYear: targetYear,
        includePreviousMonths,
      }),
    [members, monthlyDues, targetMonth, targetYear, includePreviousMonths]
  );

  // Reset modal defaults cleanly on open
  useEffect(() => {
    if (!isOpen) return;
    const nextMonth = initialMonth ?? dhakaTarget.billingMonth;
    const nextYear = initialYear ?? dhakaTarget.billingYear;
    setTargetMonth(nextMonth);
    setTargetYear(nextYear);
    setIncludePreviousMonths(true);
    setSelectedStage(
      nextMonth === dhakaTarget.billingMonth && nextYear === dhakaTarget.billingYear
        ? dhakaTarget.milestone?.milestoneDay ?? 'general'
        : 'general'
    );
    setSearchQuery('');
    setStatusFilter('all');
    setWhatsappSentIds(new Set());
    setCopiedMemberId(null);
    setFeedback(null);
  }, [
    isOpen,
    initialMonth,
    initialYear,
    dhakaTarget.billingMonth,
    dhakaTarget.billingYear,
    dhakaTarget.milestone,
  ]);

  // Select all matched unpaid members whenever target period, scope, or open state changes
  useEffect(() => {
    if (!isOpen) return;
    setSelectedIds(new Set(unpaidTargets.map((t) => t.member.id)));
  }, [isOpen, targetMonth, targetYear, includePreviousMonths, unpaidTargets.length]);

  const activeMilestone = useMemo(
    () => (selectedStage === 'general' ? null : getMilestonePresetByDay(selectedStage)),
    [selectedStage]
  );

  const multiMonthCount = useMemo(
    () => unpaidTargets.filter((t) => t.hasPreviousArrears).length,
    [unpaidTargets]
  );

  const currentOnlyCount = useMemo(
    () => unpaidTargets.filter((t) => !t.hasPreviousArrears && t.hasCurrentDue).length,
    [unpaidTargets]
  );

  const partialCount = useMemo(
    () => unpaidTargets.filter((t) => t.status === 'partial').length,
    [unpaidTargets]
  );

  const filteredTargets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unpaidTargets.filter((t) => {
      if (statusFilter === 'multi_month' && !t.hasPreviousArrears) return false;
      if (statusFilter === 'current_only' && (t.hasPreviousArrears || !t.hasCurrentDue)) {
        return false;
      }
      if (statusFilter === 'partial' && t.status !== 'partial') return false;
      if (!q) return true;
      return (
        t.member.full_name.toLowerCase().includes(q) ||
        t.member.member_code.toLowerCase().includes(q) ||
        (t.member.email || '').toLowerCase().includes(q)
      );
    });
  }, [unpaidTargets, searchQuery, statusFilter]);

  const selectedTargets = useMemo(
    () => unpaidTargets.filter((t) => selectedIds.has(t.member.id)),
    [unpaidTargets, selectedIds]
  );

  const selectedPrincipalTotal = useMemo(
    () => selectedTargets.reduce((sum, item) => sum + item.grandPrincipalOutstanding, 0),
    [selectedTargets]
  );

  const selectedFineTotal = useMemo(
    () => selectedTargets.reduce((sum, item) => sum + item.grandFineOutstanding, 0),
    [selectedTargets]
  );

  const selectedGrandTotal = useMemo(
    () => selectedTargets.reduce((sum, item) => sum + item.grandTotalOutstanding, 0),
    [selectedTargets]
  );

  const selectedEmailList = useMemo(
    () =>
      Array.from(
        new Set(
          selectedTargets
            .map((t) => (t.member.email || '').trim().toLowerCase())
            .filter((e) => e.includes('@'))
        )
      ),
    [selectedTargets]
  );

  const gmailHref = useMemo(
    () =>
      buildGmailComposeBccUrl({
        unpaidTargets: selectedTargets,
        billingMonth: targetMonth,
        billingYear: targetYear,
        milestone: activeMilestone,
        includePreviousMonths,
        customNote,
      }),
    [selectedTargets, targetMonth, targetYear, activeMilestone, includePreviousMonths, customNote]
  );

  const mailtoHref = useMemo(
    () =>
      buildMailtoBccForUnpaid({
        unpaidTargets: selectedTargets,
        billingMonth: targetMonth,
        billingYear: targetYear,
        milestone: activeMilestone,
        includePreviousMonths,
        customNote,
      }),
    [selectedTargets, targetMonth, targetYear, activeMilestone, includePreviousMonths, customNote]
  );

  // Show consolidated message preview for the first selected multi-month member (or general notice if single-month)
  const samplePreviewTarget = useMemo(
    () =>
      selectedTargets.find((t) => t.hasPreviousArrears) ||
      selectedTargets[0] ||
      null,
    [selectedTargets]
  );

  const previewCopy = useMemo(() => {
    if (samplePreviewTarget) {
      const personal = buildConsolidatedDueReminderCopy({
        target: samplePreviewTarget,
        milestone: activeMilestone,
        customNote,
      });
      return {
        label: `Sample Personal Message (${samplePreviewTarget.member.member_code} · ${samplePreviewTarget.member.full_name})`,
        subject: personal.emailSubject,
        body: personal.emailText,
      };
    }
    const general = buildNoticeTextAndSubject({
      billingMonth: targetMonth,
      billingYear: targetYear,
      milestone: activeMilestone,
      includePreviousMonths,
      customNote,
    });
    return {
      label: 'General Email Notice Preview',
      subject: general.subject,
      body: general.body,
    };
  }, [samplePreviewTarget, targetMonth, targetYear, activeMilestone, includePreviousMonths, customNote]);

  const { deadlineMonth } = getDueDeadline(targetMonth, targetYear);
  const deadlineLabel = `${MONTHLY_DEADLINE_DAY} ${getMonthName(deadlineMonth)}`;

  const allFilteredSelected =
    filteredTargets.length > 0 && filteredTargets.every((t) => selectedIds.has(t.member.id));

  const toggleSelectMember = (memberId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(memberId)) next.delete(memberId);
      else next.add(memberId);
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filteredTargets.forEach((t) => next.delete(t.member.id));
      } else {
        filteredTargets.forEach((t) => next.add(t.member.id));
      }
      return next;
    });
  };

  const handleDispatchInApp = async () => {
    if (selectedTargets.length === 0) return;
    setSending(true);
    setFeedback(null);

    const res = await sendUnpaidDueReminders({
      month: targetMonth,
      year: targetYear,
      memberIds: selectedTargets.map((t) => t.member.id),
      milestoneDay: selectedStage === 'general' ? null : selectedStage,
      includePreviousMonths,
      customNote,
    });

    setSending(false);

    if (!res.success) {
      setFeedback({
        type: 'error',
        text: res.error || 'Failed to deliver in-app dues notices.',
      });
      return;
    }

    if (res.unpaidCount === 0) {
      setFeedback({
        type: 'success',
        text: `All members have settled ${getMonthName(targetMonth)} ${targetYear} and prior arrears. Zero notices needed.`,
      });
      return;
    }

    setFeedback({
      type: 'success',
      text: `Delivered ${includePreviousMonths ? 'consolidated (previous + current)' : getMonthName(targetMonth)} portal notices to ${res.notifiedCount} selected unpaid member${
        res.notifiedCount === 1 ? '' : 's'
      }. Each member sees only their own dues & fine breakdown.`,
    });
  };

  const handleCopyEmails = async () => {
    if (selectedEmailList.length === 0) return;
    try {
      await navigator.clipboard.writeText(selectedEmailList.join(', '));
      setCopiedEmails(true);
      setTimeout(() => setCopiedEmails(false), 2000);
    } catch {
      // ignore clipboard permission denial
    }
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(`${previewCopy.subject}\n\n${previewCopy.body}`);
      setCopiedMessage(true);
      setTimeout(() => setCopiedMessage(false), 2000);
    } catch {
      // ignore clipboard permission denial
    }
  };

  const handleCopyIndividualNotice = async (targetId: string) => {
    const target = unpaidTargets.find((t) => t.member.id === targetId);
    if (!target) return;
    const copy = buildConsolidatedDueReminderCopy({
      target,
      milestone: activeMilestone,
      customNote,
    });
    try {
      await navigator.clipboard.writeText(copy.emailText);
      setCopiedMemberId(targetId);
      setTimeout(() => setCopiedMemberId((prev) => (prev === targetId ? null : prev)), 2000);
    } catch {
      // ignore clipboard permission denial
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Manual Unpaid Dues Notice Studio"
      subtitle={`Consolidated arrears + late fines & ${getMonthName(targetMonth)} cycle · Fine-free deadline ${deadlineLabel}`}
      icon={<BellRing className="w-4 h-4" />}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4 text-xs">
        {/* Top Row: Period Selector & Consolidated vs Single-Month Switch */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pb-3.5 border-b border-[#DFE6F0] dark:border-[#233452]">
          <div className="lg:col-span-5 flex items-center gap-2">
            <select
              value={targetMonth}
              onChange={(e) => {
                setTargetMonth(Number(e.target.value));
                setWhatsappSentIds(new Set());
                setFeedback(null);
              }}
              aria-label="Billing Month"
              className="flex-1 px-2.5 py-2 text-xs font-semibold bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-slate-100 cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
            >
              {MONTH_NAMES.map((name, idx) => (
                <option key={idx + 1} value={idx + 1} className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100">
                  {name}
                </option>
              ))}
            </select>
            <select
              value={targetYear}
              onChange={(e) => {
                setTargetYear(Number(e.target.value));
                setWhatsappSentIds(new Set());
                setFeedback(null);
              }}
              aria-label="Billing Year"
              className="w-22 px-2.5 py-2 text-xs font-mono font-semibold tabular-nums bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-slate-100 cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
            >
              {FISCAL_YEARS.map((yr) => (
                <option key={yr} value={yr} className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100">
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 bg-[#EFF3F9]/85 dark:bg-[#17243C]/80 border border-[#DFE6F0] dark:border-[#233452] rounded-xl p-1">
            <button
              type="button"
              onClick={() => {
                setIncludePreviousMonths(true);
                setStatusFilter('all');
                setFeedback(null);
              }}
              className={`flex-1 min-h-[36px] px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                includePreviousMonths
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                  : 'text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B2E] dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>Combined: Prev Fines + Current</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIncludePreviousMonths(false);
                setStatusFilter('all');
                setFeedback(null);
              }}
              className={`flex-1 min-h-[36px] px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                !includePreviousMonths
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                  : 'text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B2E] dark:hover:text-white'
              }`}
            >
              <span>{getMonthName(targetMonth)} Only</span>
            </button>
          </div>
        </div>

        {/* Stage Presets (1 / 5 / 10 / 12 / General) */}
        <div className="flex flex-wrap items-center gap-1.5 bg-[#EFF3F9]/75 dark:bg-[#17243C]/70 border border-[#DFE6F0] dark:border-[#233452] rounded-xl p-1">
          {STAGE_OPTIONS.map((stage) => {
            const active = selectedStage === stage.id;
            const isTodayCycle =
              typeof stage.id === 'number' &&
              DUE_REMINDER_SCHEDULE_DAYS.includes(stage.id) &&
              targetMonth === dhakaTarget.billingMonth &&
              targetYear === dhakaTarget.billingYear &&
              dhakaTarget.milestone?.milestoneDay === stage.id;

            return (
              <button
                key={String(stage.id)}
                type="button"
                onClick={() => setSelectedStage(stage.id)}
                title={stage.hint}
                className={`flex-1 min-w-[78px] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                  active
                    ? 'bg-white dark:bg-[#0D172B] text-[#1D4ED8] dark:text-[#60A5FA] shadow-xs border border-[#DFE6F0] dark:border-[#233452]'
                    : 'text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B2E] dark:hover:text-white'
                }`}
              >
                {isTodayCycle && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      active ? 'bg-emerald-500' : 'bg-emerald-500/80'
                    }`}
                  />
                )}
                <span>{stage.label}</span>
              </button>
            );
          })}
        </div>

        {/* 4-Metric Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="px-3 py-2.5 rounded-xl bg-[#EFF3F9]/70 dark:bg-[#17243C]/70 border border-[#DFE6F0] dark:border-[#233452]">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#4E5E78] dark:text-[#9BB0CD] block">
              Selected Unpaid
            </span>
            <span className="text-sm font-bold text-[#0F1B2E] dark:text-[#F3F6FC] font-mono tabular-nums mt-0.5 block">
              {selectedTargets.length} / {unpaidTargets.length}
            </span>
            <span className="text-[10px] text-[#4E5E78] dark:text-[#9BB0CD] tabular-nums">
              {multiMonthCount} multi-month
            </span>
          </div>
          <div className="px-3 py-2.5 rounded-xl bg-[#EFF3F9]/70 dark:bg-[#17243C]/70 border border-[#DFE6F0] dark:border-[#233452]">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#4E5E78] dark:text-[#9BB0CD] block">
              Principal Due
            </span>
            <span className="text-sm font-bold text-[#0F1B2E] dark:text-[#F3F6FC] font-mono tabular-nums mt-0.5 block">
              {formatBDT(selectedPrincipalTotal)}
            </span>
            <span className="text-[10px] text-[#4E5E78] dark:text-[#9BB0CD]">
              Monthly installments
            </span>
          </div>
          <div className="px-3 py-2.5 rounded-xl bg-[#EFF3F9]/70 dark:bg-[#17243C]/70 border border-[#DFE6F0] dark:border-[#233452]">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#4E5E78] dark:text-[#9BB0CD] block">
              Accrued Fines
            </span>
            <span className="text-sm font-bold text-amber-600 dark:text-amber-400 font-mono tabular-nums mt-0.5 block">
              {formatBDT(selectedFineTotal)}
            </span>
            <span className="text-[10px] text-[#4E5E78] dark:text-[#9BB0CD]">
              ৳50/share late fine
            </span>
          </div>
          <div className="px-3 py-2.5 rounded-xl bg-[#EFF3F9]/70 dark:bg-[#17243C]/70 border border-[#DFE6F0] dark:border-[#233452]">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#4E5E78] dark:text-[#9BB0CD] block">
              Grand Payable
            </span>
            <span className="text-sm font-bold text-rose-600 dark:text-rose-400 font-mono tabular-nums mt-0.5 block">
              {formatBDT(selectedGrandTotal)}
            </span>
            <span className="text-[10px] text-[#15803D] dark:text-[#4ADE80] tabular-nums">
              {whatsappSentIds.size} WA · {selectedEmailList.length} Email
            </span>
          </div>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-start gap-2 leading-relaxed ${
              feedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/35 dark:text-emerald-200 dark:border-emerald-800/50'
                : feedback.type === 'warning'
                ? 'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/35 dark:text-amber-200 dark:border-amber-800/50'
                : 'bg-rose-50 text-rose-900 border-rose-200 dark:bg-rose-950/35 dark:text-rose-200 dark:border-rose-800/50'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Filter & Selection Toolbar */}
        {unpaidTargets.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-[#4E5E78] dark:text-[#9BB0CD] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search unpaid member or BND code..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-[#F3F6FC] placeholder:text-[#4E5E78]/70 dark:placeholder:text-[#9BB0CD]/60 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>

            <div className="flex items-center gap-1 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl p-1 max-w-full overflow-x-auto">
              {(
                [
                  { id: 'all', label: `All (${unpaidTargets.length})` },
                  ...(includePreviousMonths
                    ? [
                        { id: 'multi_month' as const, label: `Multi-Month (${multiMonthCount})` },
                        { id: 'current_only' as const, label: `Current Only (${currentOnlyCount})` },
                      ]
                    : []),
                  { id: 'partial', label: `Partial (${partialCount})` },
                ] as { id: ArrearsFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap tabular-nums transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-white dark:bg-[#0D172B] text-[#0F1B2E] dark:text-white shadow-xs'
                      : 'text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B2E] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleSelectAllFiltered}
              className="px-2.5 py-1.5 text-[11px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 border border-[#DFE6F0] dark:border-[#233452] rounded-xl cursor-pointer whitespace-nowrap"
            >
              {allFilteredSelected ? 'Deselect All' : 'Select All'}
            </button>
          </div>
        )}

        {/* Consolidated Unpaid Members Checklist Table */}
        <div className="border border-[#DFE6F0] dark:border-[#233452] rounded-xl overflow-hidden">
          <div className="max-h-60 overflow-y-auto divide-y divide-[#DFE6F0] dark:divide-[#233452] bg-white dark:bg-[#0D172B]">
            {unpaidTargets.length === 0 ? (
              <div className="py-8 px-4 text-center text-[#4E5E78] dark:text-[#9BB0CD] space-y-1.5">
                <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto" />
                <p className="font-semibold text-[#0F1B2E] dark:text-slate-100">
                  Everyone has paid for {getMonthName(targetMonth)} {targetYear}
                  {includePreviousMonths ? ' and previous months' : ''}!
                </p>
                <p className="text-[11px]">Zero unpaid dues or pending fines remain.</p>
              </div>
            ) : filteredTargets.length === 0 ? (
              <div className="py-7 px-4 text-center text-[#4E5E78] dark:text-[#9BB0CD]">
                No unpaid members match your filter.
              </div>
            ) : (
              filteredTargets.map((target) => {
                const isChecked = selectedIds.has(target.member.id);
                const isWaSent = whatsappSentIds.has(target.member.id);
                const isRowCopied = copiedMemberId === target.member.id;
                const hasPhone = (target.member.phone || '').replace(/\D/g, '').length >= 10;

                return (
                  <div
                    key={target.member.id}
                    className={`px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 transition-colors ${
                      isChecked
                        ? 'bg-[#EFF3F9]/45 dark:bg-[#17243C]/45'
                        : 'hover:bg-[#EFF3F9]/40 dark:hover:bg-[#17243C]/40 opacity-75'
                    }`}
                  >
                    <label className="flex items-start gap-3 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSelectMember(target.member.id)}
                        className="mt-1 w-4 h-4 rounded border-[#CBD5E1] dark:border-[#334155] text-[#1D4ED8] focus:ring-[#1D4ED8] cursor-pointer shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 truncate">
                          <span className="font-mono text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD] tabular-nums">
                            {target.member.member_code}
                          </span>
                          <span className="font-semibold text-[#0F1B2E] dark:text-[#F3F6FC] truncate">
                            {target.member.full_name}
                          </span>
                          {target.unpaidInstallmentMonthCount === 0 && target.grandFineOutstanding > 0 ? (
                            <span className="text-[10px] font-bold text-[#92600A] dark:text-[#F0C56E] shrink-0">
                              · Fine only
                            </span>
                          ) : target.unpaidInstallmentMonthCount > 1 ? (
                            <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 tabular-nums shrink-0">
                              · {target.unpaidInstallmentMonthCount} mo dues
                            </span>
                          ) : null}
                        </div>

                        <p className="text-[11px] text-[#4E5E78] dark:text-[#9BB0CD] truncate mt-0.5 tabular-nums">
                          {target.unpaidInstallmentMonthCount === 0 && target.grandFineOutstanding > 0 ? (
                            <span>
                              All installments paid · Late fine due:{' '}
                              {formatBDT(target.grandFineOutstanding)}
                            </span>
                          ) : target.hasPreviousArrears ? (
                            <>
                              <span>
                                {target.previousPrincipalUnpaidMonths.length > 0
                                  ? `Prev ${target.previousPrincipalUnpaidMonths.length}m: ${formatBDT(
                                      target.previousPrincipalOutstanding
                                    )}`
                                  : 'Prev installments paid'}
                                {target.previousFineOutstanding > 0
                                  ? ` + ${formatBDT(target.previousFineOutstanding)} fine`
                                  : ''}
                              </span>
                              {target.hasCurrentDue ? (
                                <span>
                                  {' · '}
                                  {getMonthName(target.billingMonth).slice(0, 3)}:{' '}
                                  {formatBDT(target.currentPrincipalOutstanding)}
                                </span>
                              ) : (
                                <span> · Current cycle paid</span>
                              )}
                            </>
                          ) : (
                            <>
                              <span>
                                {target.sharesCount} {target.sharesCount === 1 ? 'share' : 'shares'}
                                {target.currentFineOutstanding > 0
                                  ? ` · Incl. ${formatBDT(target.currentFineOutstanding)} fine`
                                  : ` · ${getMonthName(target.billingMonth)} ${target.billingYear}`}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </label>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 w-full sm:w-auto pl-7 sm:pl-0">
                      <div className="text-left sm:text-right tabular-nums mr-1">
                        <span className="font-mono font-bold text-rose-600 dark:text-rose-400 block leading-tight">
                          {formatBDT(target.grandTotalOutstanding)}
                        </span>
                        <span className="text-[10px] text-[#4E5E78] dark:text-[#9BB0CD]">
                          {target.grandFineOutstanding > 0
                            ? `${formatBDT(target.grandPrincipalOutstanding)} + ${formatBDT(
                                target.grandFineOutstanding
                              )} জরিমানা`
                            : target.status === 'partial'
                            ? 'Partial due'
                            : `${target.sharesCount} share${target.sharesCount === 1 ? '' : 's'}`}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyIndividualNotice(target.member.id)}
                          title="Copy personalized notice for this member"
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B2E] dark:hover:text-white border border-[#DFE6F0] dark:border-[#233452] hover:bg-[#EFF3F9] dark:hover:bg-[#17243C] transition-colors cursor-pointer"
                        >
                          {isRowCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <a
                          href={buildWhatsAppDueReminderUrl({
                            target,
                            milestone: activeMilestone,
                            customNote,
                          })}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            setWhatsappSentIds((prev) => new Set(prev).add(target.member.id))
                          }
                          className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                            isWaSent
                              ? 'bg-emerald-500/15 text-[#15803D] dark:text-[#4ADE80] border-emerald-500/40'
                              : 'text-[#15803D] dark:text-[#4ADE80] hover:bg-emerald-500/10 border-emerald-500/25'
                          }`}
                          title={
                            hasPhone
                              ? 'Open WhatsApp with full consolidated breakdown'
                              : 'Open WhatsApp share text (no phone saved)'
                          }
                        >
                          {isWaSent ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <MessageCircle className="w-3.5 h-3.5" />
                          )}
                          <span>{isWaSent ? 'Sent' : 'WhatsApp'}</span>
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Custom Note + Live Preview */}
        {unpaidTargets.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="font-semibold text-[#0F1B2E] dark:text-slate-200">
                Optional Note (Appended to Portal Notice, Gmail &amp; WhatsApp)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B2E] dark:hover:text-white cursor-pointer whitespace-nowrap"
                >
                  {copiedMessage ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-500" />
                      <span>Copied Sample</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy Sample</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreview((p) => !p)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline cursor-pointer whitespace-nowrap"
                >
                  {showPreview ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  <span>{showPreview ? 'Hide Preview' : 'Preview Message'}</span>
                </button>
              </div>
            </div>

            <textarea
              rows={2}
              maxLength={350}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="e.g. Please send bKash, Nagad, Rocket or Sonali Bank deposit slip to Treasurer before 8 PM."
              className="w-full px-3 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-xs text-[#0F1B2E] dark:text-[#F3F6FC] placeholder:text-[#4E5E78]/70 dark:placeholder:text-[#9BB0CD]/60 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
            />

            {showPreview && (
              <div className="p-3 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] space-y-1.5 text-[11px]">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
                  {previewCopy.label}
                </div>
                <div className="font-bold text-[#0F1B2E] dark:text-white">
                  Subject: {previewCopy.subject}
                </div>
                <pre className="whitespace-pre-wrap font-sans text-[#4E5E78] dark:text-slate-300 leading-relaxed max-h-48 overflow-y-auto">
                  {previewCopy.body}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* Manual Multi-Channel Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-[#DFE6F0] dark:border-[#233452]">
          <div className="flex flex-wrap items-center gap-2">
            {gmailHref && (
              <a
                href={gmailHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F1B2E] dark:text-slate-100 bg-[#EFF3F9] dark:bg-[#17243C] hover:bg-[#DFE6F0] dark:hover:bg-[#1E2F4D] border border-[#DFE6F0] dark:border-[#233452] rounded-xl transition-colors whitespace-nowrap"
              >
                <Mail className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                <span>Open Gmail (BCC {selectedEmailList.length})</span>
              </a>
            )}
            {mailtoHref && (
              <a
                href={mailtoHref}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B2E] dark:hover:text-white border border-[#DFE6F0] dark:border-[#233452] rounded-xl transition-colors whitespace-nowrap"
              >
                <span>Mail App</span>
              </a>
            )}
            {selectedEmailList.length > 0 && (
              <button
                type="button"
                onClick={handleCopyEmails}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B2E] dark:hover:text-white border border-[#DFE6F0] dark:border-[#233452] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedEmails ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Copied {selectedEmailList.length} Emails</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Emails</span>
                  </>
                )}
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={selectedTargets.length === 0 || sending}
            onClick={handleDispatchInApp}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl disabled:opacity-50 cursor-pointer whitespace-nowrap w-full sm:w-auto sm:ml-auto"
          >
            <Send className="w-3.5 h-3.5" />
            <span>
              {sending
                ? 'Delivering...'
                : `Send Portal Notice (${selectedTargets.length})`}
            </span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
