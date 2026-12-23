import React, { useState, useEffect, useRef } from 'react';
import { useClubData } from '../hooks/useClubData';
import { useAuth } from '../hooks/useAuth';
import { FISCAL_YEARS, MONTH_NAMES, formatBDT, getMonthName } from '../utils/formatters';
import {
  FINE_PER_SHARE,
  getBillingPeriodFromPaymentDate,
  getDueDeadline,
  isAfterMonthDeadline,
} from '../utils/fineCalculator';
import {
  buildPaymentReceiptPayload,
  downloadPaymentReceiptImage,
} from '../utils/receiptGenerator';
import { MonthlyDue } from '../types';
import { AnimatePresence, motion } from 'motion/react';
import { Modal } from './ui/Modal';
import { ModalLottie } from './ui/ModalLottie';
import { PaymentReceiptModal } from './PaymentReceiptModal';
import { ProofImageLinkField } from './ProofImageLinkField';
import { isValidProofUrlInput } from '../utils/proofImageUtils';
import { usePrefersReducedMotion } from './LoginLottieStage';
import crestImage from '../assets/images/bondhon_club_crest_1793703027252.jpg';
import { CheckCircle2, AlertCircle, CreditCard, Calendar, User, AlertTriangle, Loader2, Receipt, PlusCircle, ImageDown } from 'lucide-react';

interface RecordPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMemberId?: string;
  initialMonth?: number;
  initialYear?: number;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  isOpen,
  onClose,
  initialMemberId,
  initialMonth,
  initialYear,
}) => {
  const { members, monthlyDues, selectedYear, selectedMonth, recordNewPayment, myMemberRecord } = useClubData();
  const { profile } = useAuth();

  const todayStr = new Date().toISOString().substring(0, 10);
  const initialPeriod = getBillingPeriodFromPaymentDate(todayStr);

  const [memberId, setMemberId] = useState<string>(initialMemberId || (members[0]?.id || ''));
  const [paidDate, setPaidDate] = useState<string>(todayStr);
  const [autoSyncMonth, setAutoSyncMonth] = useState<boolean>(!initialMemberId);
  const [month, setMonth] = useState<number>(initialMonth || selectedMonth || initialPeriod.billingMonth);
  const [year, setYear] = useState<number>(initialYear || selectedYear || initialPeriod.billingYear);
  const [amountPaid, setAmountPaid] = useState<number>(500);
  const [amountDue, setAmountDue] = useState<number>(500);
  const [fineDue, setFineDue] = useState<number>(0);
  const [finePaid, setFinePaid] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<string>('Cash');
  const [notes, setNotes] = useState<string>('');
  const [proofImageUrl, setProofImageUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [downloadingImage, setDownloadingImage] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [savedDue, setSavedDue] = useState<MonthlyDue | null>(null);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);

  const prefersReducedMotion = usePrefersReducedMotion();
  const membersRef = useRef(members);
  membersRef.current = members;

  // Sync when modal opens
  useEffect(() => {
    if (!isOpen) {
      setLoading(false);
      setMessage(null);
      setSavedDue(null);
      setReceiptModalOpen(false);
      return;
    }
    const nowStr = new Date().toISOString().substring(0, 10);
    setPaidDate(nowStr);
    setMessage(null);
    setSavedDue(null);
    setReceiptModalOpen(false);
    setProofImageUrl('');
    setLoading(false);
    const currentMembers = membersRef.current;
    if (initialMemberId) {
      setMemberId(initialMemberId);
      setAutoSyncMonth(false);
      if (initialMonth) setMonth(initialMonth);
      if (initialYear) setYear(initialYear);
    } else {
      if (currentMembers.length > 0) {
        setMemberId((prev) => prev || currentMembers[0].id);
      }
      const period = getBillingPeriodFromPaymentDate(nowStr);
      setMonth(initialMonth || period.billingMonth);
      setYear(initialYear || period.billingYear);
      setAutoSyncMonth(true);
    }
  }, [isOpen, initialMemberId, initialMonth, initialYear]);

  // If autoSyncMonth is enabled and paidDate changes, map payment month -> previous billing month
  const handlePaidDateChange = (nextDate: string) => {
    setPaidDate(nextDate);
    if (autoSyncMonth && nextDate) {
      const period = getBillingPeriodFromPaymentDate(nextDate);
      setMonth(period.billingMonth);
      setYear(period.billingYear);
    }
  };

  const handleToggleAutoSync = (checked: boolean) => {
    setAutoSyncMonth(checked);
    if (checked && paidDate) {
      const period = getBillingPeriodFromPaymentDate(paidDate);
      setMonth(period.billingMonth);
      setYear(period.billingYear);
    }
  };

  // Automatically calculate principal + late fee based on payment date vs 12th of (billingMonth + 1)
  useEffect(() => {
    const sel = members.find((m) => m.id === memberId);
    if (sel) {
      setAmountDue(sel.monthly_contribution);
      setAmountPaid(sel.monthly_contribution);
      const refDate = paidDate || new Date();
      const isLate = isAfterMonthDeadline(month, year, refDate);
      const suggestedFine = isLate ? (sel.shares_count || 1) * FINE_PER_SHARE : 0;
      setFineDue(suggestedFine);
      setFinePaid(suggestedFine);
    }
  }, [memberId, month, year, paidDate, members]);

  const selectedMember = members.find((m) => m.id === memberId);
  const existingPaidRecord = monthlyDues.find(
    (d) =>
      d.member_id === memberId &&
      d.month === month &&
      d.year === year &&
      Number(d.amount_paid || 0) + Number(d.fine_paid || 0) > 0
  );
  const { deadlineMonth, deadlineYear, deadlineDay } = getDueDeadline(month, year);
  const isPaidDateLate = isAfterMonthDeadline(month, year, paidDate || new Date());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || message?.type === 'success') return;
    if (!isValidProofUrlInput(proofImageUrl)) {
      setMessage({
        type: 'error',
        text: 'Please enter a valid http:// or https:// image proof link, or leave the link blank.',
      });
      return;
    }
    setLoading(true);
    setMessage(null);

    const cleanProofUrl = proofImageUrl.trim() || null;

    const res = await recordNewPayment({
      memberId,
      month,
      year,
      amountPaid: Number(amountPaid),
      amountDue: Number(amountDue),
      fineDue: Number(fineDue),
      finePaid: Number(finePaid),
      paidAt: paidDate ? new Date(paidDate).toISOString() : new Date().toISOString(),
      paymentMethod,
      notes: notes.trim() ? `${paymentMethod} - ${notes.trim()}` : paymentMethod,
      proofImageUrl: cleanProofUrl,
    });

    setLoading(false);

    if (res.success) {
      const totalSaved = Number(amountPaid) + Number(finePaid);
      const fallbackDue: MonthlyDue = {
        id: `due-${year}-${month}-${memberId}-${Date.now()}`,
        member_id: memberId,
        member: selectedMember,
        month,
        year,
        amount_due: Number(amountDue),
        amount_paid: Number(amountPaid),
        fine_due: Number(fineDue),
        fine_paid: Number(finePaid),
        status: Number(amountPaid) >= Number(amountDue) ? 'paid' : Number(amountPaid) > 0 ? 'partial' : 'unpaid',
        paid_at: paidDate ? new Date(paidDate).toISOString() : new Date().toISOString(),
        payment_method: paymentMethod,
        recorded_by_name: myMemberRecord?.full_name || profile?.full_name || 'Admin',
        notes: notes.trim() ? `${paymentMethod} - ${notes.trim()}` : paymentMethod,
        proof_image_url: cleanProofUrl,
      };
      setSavedDue(res.due || fallbackDue);
      setMessage({
        type: 'success',
        text: `পেমেন্ট সফলভাবে এন্ট্রি হয়েছে! (${selectedMember?.full_name}: ৳${totalSaved})`,
      });
    } else {
      setMessage({
        type: 'error',
        text: res.error || 'পেমেন্ট সংরক্ষণ করতে সমস্যা হয়েছে।',
      });
    }
  };

  const handleInstantDownloadReceiptImage = async () => {
    if (!savedDue || downloadingImage) return;
    setDownloadingImage(true);
    try {
      const payload = buildPaymentReceiptPayload(
        savedDue,
        selectedMember || null,
        myMemberRecord?.full_name || profile?.full_name || 'Authorized Club Treasurer'
      );
      await downloadPaymentReceiptImage(payload, crestImage);
    } finally {
      setTimeout(() => setDownloadingImage(false), 300);
    }
  };

  const handleRecordAnother = () => {
    setMessage(null);
    setSavedDue(null);
    setNotes('');
    setProofImageUrl('');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Record Payment"
      subtitle="Treasurer & Admin Ledger Entry"
      icon={<CreditCard className="w-4 h-4" />}
      lottieSrc="/lottie/payment-record.json"
      lottieSuccess={message?.type === 'success'}
      lottieSpeed={loading ? 1.35 : 1}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        {/* Live LottieFiles Payment Summary Banner */}
        <div className="flex items-center gap-3.5 p-3 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452]">
          <div className="w-14 h-14 rounded-xl bg-white dark:bg-slate-100/95 border border-[#DFE6F0] dark:border-[#223862] flex items-center justify-center p-1 shrink-0 overflow-hidden shadow-2xs">
            <ModalLottie
              src="/lottie/payment-record.json"
              isSuccess={message?.type === 'success'}
              speed={loading ? 1.4 : 0.95}
              fallbackIcon={<CreditCard className="w-6 h-6 text-[#1D4ED8]" />}
              className="w-full h-full"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0F1B2E] dark:text-[#F3F6FC] truncate">
                {selectedMember ? `${selectedMember.full_name} (${selectedMember.member_code})` : 'Select Member'}
              </span>
              <span className="text-sm font-extrabold font-mono tabular-nums text-[#0369A1] dark:text-[#38BDF8] shrink-0">
                {formatBDT(Number(amountPaid) + Number(finePaid))}
              </span>
            </div>
            <p className="text-[11px] text-[#4E5E78] dark:text-[#9BB0CD] mt-0.5 truncate">
              {getMonthName(month)} {year} · {paymentMethod}
              {Number(finePaid) > 0 ? ` · Incl. ${formatBDT(finePaid)} fine` : ''}
            </p>
          </div>
        </div>

        {existingPaidRecord && !message && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/12 border border-amber-500/35 text-xs text-amber-800 dark:text-amber-300"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <strong className="font-bold block">Duplicate Payment Warning</strong>
              <span>
                {selectedMember?.full_name || 'This member'} already has a recorded payment of{' '}
                {formatBDT(
                  Number(existingPaidRecord.amount_paid || 0) +
                    Number(existingPaidRecord.fine_paid || 0)
                )}{' '}
                for {getMonthName(month)} {year} ({existingPaidRecord.status.toUpperCase()}).
                Submitting will update that existing entry instead of creating a duplicate.
              </span>
            </div>
          </div>
        )}

        <AnimatePresence>
          {message && (
            <motion.div
              key={message.type}
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className={`p-3.5 rounded-xl text-xs border space-y-2.5 ${
                message.type === 'success'
                  ? 'bg-[#0369A1]/10 text-[#0369A1] dark:text-[#38BDF8] border-[#0369A1]/25 dark:border-[#38BDF8]/35'
                  : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/40'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {message.type === 'success' ? (
                  <ModalLottie
                    src="/lottie/payment-success.json"
                    isSuccess={true}
                    fallbackIcon={<CheckCircle2 className="w-4 h-4 shrink-0" />}
                    className="w-7 h-7 shrink-0"
                  />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span className="font-semibold flex-1">{message.text}</span>
              </div>

              {message.type === 'success' &&
                savedDue &&
                Number(savedDue.amount_paid || 0) + Number(savedDue.fine_paid || 0) > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#38BDF8]/25">
                    <button
                      type="button"
                      onClick={handleInstantDownloadReceiptImage}
                      disabled={downloadingImage}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg shadow-xs cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap"
                    >
                      <ImageDown className="w-3.5 h-3.5" />
                      <span>
                        {downloadingImage ? 'Saving Image...' : 'Download Receipt Image (PNG)'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setReceiptModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#0F1B2E] dark:text-slate-200 bg-white/80 dark:bg-[#111B2E] hover:bg-white dark:hover:bg-[#18294A] border border-[#DFE6F0] dark:border-[#233452] rounded-lg cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <Receipt className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                      <span>Preview / Print</span>
                    </button>
                  </div>
                )}
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Member Selection */}
          <div>
            <label className="font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
              <span>Member</span>
            </label>
            <select
              required
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              className="w-full px-3 py-2.5 text-xs sm:text-sm bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8] text-[#0F1B2E] dark:text-[#F3F6FC] cursor-pointer"
            >
              {members.map((m) => (
                <option
                  key={m.id}
                  value={m.id}
                  className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-[#F3F6FC]"
                >
                  {m.member_code} - {m.full_name} ({m.shares_count > 1 ? `${m.shares_count} shares · ` : ''}৳{m.monthly_contribution}/mo)
                </option>
              ))}
            </select>
            {selectedMember && (
              <div className="mt-1.5 px-3 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[11px] text-[#4E5E78] dark:text-[#9BB0CD] flex flex-wrap justify-between gap-2">
                <span>
                  Father: <strong className="text-[#0F1B2E] dark:text-slate-200">{selectedMember.father_name || '—'}</strong>
                </span>
                <span className="tabular-nums">
                  Shares: <strong className="text-[#0F1B2E] dark:text-slate-200">{selectedMember.shares_count} ({formatBDT(selectedMember.monthly_contribution)}/mo)</strong>
                </span>
              </div>
            )}
          </div>

          {/* Month & Year Selection */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                  <span>Billing Month</span>
                </label>
                <select
                  value={month}
                  onChange={(e) => {
                    setAutoSyncMonth(false);
                    setMonth(Number(e.target.value));
                  }}
                  className="w-full px-3 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-xs sm:text-sm font-medium text-[#0F1B2E] dark:text-[#F3F6FC] focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8] cursor-pointer"
                >
                  {MONTH_NAMES.map((name, idx) => (
                    <option
                      key={idx + 1}
                      value={idx + 1}
                      className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-[#F3F6FC]"
                    >
                      {idx + 1}. {name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                  Fiscal Year
                </label>
                <select
                  value={year}
                  onChange={(e) => {
                    setAutoSyncMonth(false);
                    setYear(Number(e.target.value));
                  }}
                  className="w-full px-3 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-xs sm:text-sm font-medium font-mono tabular-nums text-[#0F1B2E] dark:text-[#F3F6FC] focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8] cursor-pointer"
                >
                  {FISCAL_YEARS.map((yr) => (
                    <option
                      key={yr}
                      value={yr}
                      className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-[#F3F6FC]"
                    >
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1 p-3 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] text-[11px]">
              <label className="flex items-center gap-2 font-medium text-[#0F1B2E] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSyncMonth}
                  onChange={(e) => handleToggleAutoSync(e.target.checked)}
                  className="rounded border-[#DFE6F0] text-[#1D4ED8] focus:ring-[#1D4ED8]"
                />
                <span>Auto-map payment date to prior billing month</span>
              </label>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] pl-5">
                <span className="text-[#4E5E78] dark:text-[#9BB0CD]">
                  Due deadline: <strong className="text-[#0F1B2E] dark:text-slate-200">{deadlineDay} {getMonthName(deadlineMonth)} {deadlineYear}</strong>
                </span>
                {isPaidDateLate ? (
                  <span className="font-bold text-[#92600A] dark:text-[#F0C56E]">
                    Past deadline (Late fine applies)
                  </span>
                ) : (
                  <span className="font-bold text-[#0369A1] dark:text-[#38BDF8]">
                    On time (No fine)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Amounts: Due & Paid */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                Principal Due (৳)
              </label>
              <input
                type="number"
                min={0}
                required
                value={amountDue}
                onChange={(e) => setAmountDue(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono tabular-nums text-sm text-[#0F1B2E] dark:text-[#F3F6FC] focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                Principal Paid (৳)
              </label>
              <input
                type="number"
                min={0}
                required
                value={amountPaid}
                onChange={(e) => setAmountPaid(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono tabular-nums text-sm font-bold text-[#0369A1] dark:text-[#38BDF8] focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>
          </div>

          {/* Quick Amount Buttons */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setAmountPaid(amountDue)}
              className="flex-1 min-w-[140px] min-h-[38px] py-1.5 px-2.5 text-xs font-semibold rounded-lg bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#7EB6FF] hover:bg-[#1D4ED8]/15 border border-[#1D4ED8]/25 dark:border-[#60A5FA]/35 transition-colors cursor-pointer whitespace-nowrap"
            >
              Full Principal (৳{amountDue})
            </button>
            <button
              type="button"
              onClick={() => setAmountPaid(500)}
              className="min-h-[38px] py-1.5 px-3 text-xs font-semibold rounded-lg bg-[#EFF3F9] dark:bg-[#17243C] text-[#0F1B2E] dark:text-slate-200 border border-[#DFE6F0] dark:border-[#233452] hover:bg-slate-200/70 dark:hover:bg-[#18294A] transition-colors cursor-pointer"
            >
              ৳500
            </button>
            <button
              type="button"
              onClick={() => setAmountPaid(0)}
              className="min-h-[38px] py-1.5 px-3 text-xs font-semibold rounded-lg bg-[#EFF3F9] dark:bg-[#17243C] text-[#4E5E78] dark:text-[#9BB0CD] border border-[#DFE6F0] dark:border-[#233452] hover:bg-slate-200/70 dark:hover:bg-[#18294A] transition-colors cursor-pointer whitespace-nowrap"
            >
              ৳0 (Unpaid)
            </button>
          </div>

          {/* Late Fine Section (12th of next month rule: 50 BDT per share) */}
          <div className="p-3.5 rounded-xl bg-[#D6AC62]/10 dark:bg-[#D6AC62]/10 border border-[#D6AC62]/30 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#92600A] dark:text-[#F0C56E]">
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Late Fine (৳50/share after {deadlineDay} {getMonthName(deadlineMonth)})</span>
              </span>
              <span className="font-mono tabular-nums font-bold text-[#0F1B2E] dark:text-[#F3F6FC]">
                Total: {formatBDT(Number(amountPaid) + Number(finePaid))}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#4E5E78] dark:text-[#9BB0CD] mb-1">
                  Fine Due (৳)
                </label>
                <input
                  type="number"
                  min={0}
                  value={fineDue}
                  onChange={(e) => setFineDue(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] rounded-lg font-mono tabular-nums text-xs text-[#0F1B2E] dark:text-[#F3F6FC] focus:outline-hidden focus:ring-2 focus:ring-[#D6AC62]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#4E5E78] dark:text-[#9BB0CD] mb-1">
                  Fine Paid (৳)
                </label>
                <input
                  type="number"
                  min={0}
                  value={finePaid}
                  onChange={(e) => setFinePaid(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] rounded-lg font-mono tabular-nums text-xs font-bold text-[#0369A1] dark:text-[#38BDF8] focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>
            </div>
          </div>

          {/* Payment Date & Method */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                Payment Date
              </label>
              <input
                type="date"
                required
                value={paidDate}
                onChange={(e) => handlePaidDateChange(e.target.value)}
                className="w-full px-3 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono text-xs text-[#0F1B2E] dark:text-[#F3F6FC] focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-xs text-[#0F1B2E] dark:text-[#F3F6FC] focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8] cursor-pointer"
              >
                <option value="Cash" className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-[#F3F6FC]">Cash</option>
                <option value="bKash" className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-[#F3F6FC]">bKash</option>
                <option value="Nagad" className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-[#F3F6FC]">Nagad</option>
                <option value="Rocket" className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-[#F3F6FC]">Rocket</option>
                <option value="Bank Transfer" className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-[#F3F6FC]">Bank Transfer</option>
              </select>
            </div>
          </div>

          {/* Note */}
          <div>
            <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
              Notes / Reference
            </label>
            <input
              type="text"
              placeholder="Receipt or bKash / Nagad / Rocket TrxID (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-xs text-[#0F1B2E] dark:text-[#F3F6FC] focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>

          <ProofImageLinkField
            value={proofImageUrl}
            onChange={setProofImageUrl}
            emphasized={paymentMethod === 'Bank Transfer'}
            label={
              paymentMethod === 'Bank Transfer'
                ? 'Bank Slip / Proof Image Link (Recommended)'
                : 'Payment Proof Image Link (Optional URL)'
            }
            helperText={
              paymentMethod === 'Bank Transfer'
                ? 'Paste the dynamic URL of the bank transfer slip or screenshot (ImgBB, Google Drive link, etc.) — no file upload.'
                : 'Optionally attach a dynamic proof image link (bank slip or transfer screenshot URL).'
            }
          />

          {/* Action buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-[#DFE6F0] dark:border-[#233452]">
            {message?.type === 'success' ? (
              <>
                {savedDue && (Number(savedDue.amount_paid || 0) + Number(savedDue.fine_paid || 0) > 0) && (
                  <button
                    type="button"
                    onClick={handleInstantDownloadReceiptImage}
                    disabled={downloadingImage}
                    className="px-4 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <ImageDown className="w-3.5 h-3.5" />
                    <span>{downloadingImage ? 'Saving Image...' : 'Download Receipt Image'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleRecordAnother}
                  className="px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] bg-[#1D4ED8]/10 hover:bg-[#1D4ED8]/15 border border-[#1D4ED8]/25 dark:border-[#60A5FA]/35 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Record Another</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-[#4E5E78] dark:text-slate-300 bg-[#EFF3F9] dark:bg-[#17243C] hover:bg-slate-200/80 dark:hover:bg-[#18294A] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  Done
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-[#4E5E78] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#17243C] rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl shadow-xs disabled:opacity-60 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>{loading ? 'Saving...' : 'Save Payment'}</span>
                </button>
              </>
            )}
          </div>
        </form>
      </div>

      <PaymentReceiptModal
        due={receiptModalOpen ? savedDue : null}
        member={selectedMember || null}
        onClose={() => setReceiptModalOpen(false)}
      />
    </Modal>
  );
};
