import React, { useState, useEffect, useRef } from 'react';
import {
  ClubProject,
  ExpensePaymentSource,
  ProjectCategory,
  ProjectExpenseItem,
  ProjectStatus,
} from '../types';
import { useClubData } from '../hooks/useClubData';
import { uploadProjectImage } from '../services/supabase/storage';
import { formatBDT } from '../utils/formatters';
import { resolveRenderableProofImageUrl } from '../utils/proofImageUtils';
import { PROJECT_CATEGORY_META, PROJECT_STATUS_META } from '../utils/projectAccounting';
import { Modal } from './ui/Modal';
import {
  Briefcase,
  CheckCircle2,
  AlertCircle,
  Upload,
  Link2,
  Plus,
  Trash2,
  Image as ImageIcon,
  Wallet,
  Landmark,
  TrendingUp,
  TrendingDown,
} from 'lucide-react';

interface ProjectFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingProject?: ClubProject | null;
  initialFocusSection?: 'settlement' | 'expense' | null;
}

const CATEGORIES: ProjectCategory[] = [
  'livestock',
  'agriculture',
  'real_estate',
  'trade',
  'welfare',
  'other',
];

const STATUSES: ProjectStatus[] = ['active', 'sold', 'completed', 'loss'];

export const ProjectFormModal: React.FC<ProjectFormModalProps> = ({
  isOpen,
  onClose,
  editingProject = null,
  initialFocusSection = null,
}) => {
  const {
    addClubProject,
    updateClubProject,
    cashInHandBalance,
    currentBankBalance,
    netClubAvailableBalance,
  } = useClubData();

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProjectCategory>('livestock');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [imgPreviewFailed, setImgPreviewFailed] = useState(false);

  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().substring(0, 10));
  const [purchasePrice, setPurchasePrice] = useState<number>(0);
  const [quantityLabel, setQuantityLabel] = useState('');
  const [fundingSource, setFundingSource] = useState<ExpensePaymentSource>('cash');

  const [projectExpenses, setProjectExpenses] = useState<ProjectExpenseItem[]>([]);
  const [newExpTitle, setNewExpTitle] = useState('');
  const [newExpAmount, setNewExpAmount] = useState<string>('');
  const [newExpDate, setNewExpDate] = useState(new Date().toISOString().substring(0, 10));

  const [status, setStatus] = useState<ProjectStatus>('active');
  const [saleDate, setSaleDate] = useState('');
  const [saleAmount, setSaleAmount] = useState<number>(0);
  const [returnDestination, setReturnDestination] = useState<ExpensePaymentSource>('cash');
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const settlementRef = useRef<HTMLDivElement | null>(null);
  const expenseRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      setSaving(false);
      setFeedback(null);
      return;
    }

    setFeedback(null);
    setSaving(false);
    setImgPreviewFailed(false);
    setNewExpTitle('');
    setNewExpAmount('');
    setNewExpDate(new Date().toISOString().substring(0, 10));

    if (editingProject) {
      setName(editingProject.name);
      setCategory(editingProject.category || 'livestock');
      setDescription(editingProject.description || '');
      setImageUrl(editingProject.image_url || '');
      setPurchaseDate((editingProject.purchase_date || new Date().toISOString()).substring(0, 10));
      setPurchasePrice(Number(editingProject.purchase_price || 0));
      setQuantityLabel(editingProject.quantity_label || '');
      setFundingSource(editingProject.funding_source || 'cash');
      setProjectExpenses(
        Array.isArray(editingProject.project_expenses) ? editingProject.project_expenses : []
      );
      setStatus(editingProject.status || 'active');
      setSaleDate(editingProject.sale_date ? editingProject.sale_date.substring(0, 10) : '');
      setSaleAmount(Number(editingProject.sale_amount || 0));
      setReturnDestination(
        editingProject.return_destination || editingProject.funding_source || 'cash'
      );
      setNotes(editingProject.notes || '');
    } else {
      setName('');
      setCategory('livestock');
      setDescription('');
      setImageUrl('');
      setPurchaseDate(new Date().toISOString().substring(0, 10));
      setPurchasePrice(0);
      setQuantityLabel('');
      setFundingSource('cash');
      setProjectExpenses([]);
      setStatus('active');
      setSaleDate('');
      setSaleAmount(0);
      setReturnDestination('cash');
      setNotes('');
    }
  }, [isOpen, editingProject]);

  useEffect(() => {
    if (!isOpen || !initialFocusSection) return;
    const timer = window.setTimeout(() => {
      if (initialFocusSection === 'settlement' && settlementRef.current) {
        settlementRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (initialFocusSection === 'expense' && expenseRef.current) {
        expenseRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [isOpen, initialFocusSection]);

  useEffect(() => {
    setImgPreviewFailed(false);
  }, [imageUrl]);

  const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setFeedback(null);
    const res = await uploadProjectImage(file);
    setUploadingImg(false);
    if (res.success && res.url) {
      setImageUrl(res.url);
    } else {
      setFeedback({
        type: 'error',
        text: res.error || 'Image upload failed. You can paste a direct image URL below.',
      });
    }
    e.target.value = '';
  };

  const handleAddExtraExpense = () => {
    const amt = Number(newExpAmount);
    if (!newExpTitle.trim() || !Number.isFinite(amt) || amt <= 0) {
      setFeedback({
        type: 'error',
        text: 'Enter a project expense title (e.g. Feed, Care, Transport) and positive amount.',
      });
      return;
    }
    setFeedback(null);
    const item: ProjectExpenseItem = {
      id: `pexp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: newExpTitle.trim(),
      amount: amt,
      date: newExpDate || new Date().toISOString().substring(0, 10),
      notes: null,
    };
    setProjectExpenses((prev) => [...prev, item]);
    setNewExpTitle('');
    setNewExpAmount('');
  };

  const handleRemoveExtraExpense = (id: string) => {
    setProjectExpenses((prev) => prev.filter((item) => item.id !== id));
  };

  const extraExpensesTotal = projectExpenses.reduce(
    (sum, item) => sum + Math.max(0, Number(item.amount || 0)),
    0
  );
  const totalInvestedCost = Math.max(0, Number(purchasePrice || 0)) + extraExpensesTotal;
  const cleanSaleAmount = Math.max(0, Number(saleAmount || 0));
  const isSettled = status !== 'active';
  const projectedPL = isSettled ? cleanSaleAmount - totalInvestedCost : 0;

  const renderableImg = imageUrl.trim().startsWith('data:image/')
    ? imageUrl.trim()
    : resolveRenderableProofImageUrl(imageUrl);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || feedback?.type === 'success') return;

    if (!name.trim()) {
      setFeedback({ type: 'error', text: 'Please enter a project or purchase name.' });
      return;
    }
    if (!purchasePrice || Number(purchasePrice) <= 0) {
      setFeedback({ type: 'error', text: 'Purchase price must be greater than ৳0.' });
      return;
    }

    // Auto-include unsubmitted typed expense row if user forgot to click "+ Add Expense"
    let finalExpenses = [...projectExpenses];
    const pendingAmt = Number(newExpAmount);
    if (newExpTitle.trim() && Number.isFinite(pendingAmt) && pendingAmt > 0) {
      finalExpenses = [
        ...finalExpenses,
        {
          id: `pexp-${Date.now()}-auto`,
          title: newExpTitle.trim(),
          amount: pendingAmt,
          date: newExpDate || purchaseDate,
          notes: null,
        },
      ];
    }

    setSaving(true);
    setFeedback(null);

    const payload = {
      name: name.trim(),
      category,
      description: description.trim(),
      image_url: imageUrl.trim() || null,
      purchase_date: purchaseDate,
      purchase_price: Number(purchasePrice),
      quantity_label: quantityLabel.trim() || null,
      funding_source: fundingSource,
      return_destination: returnDestination,
      project_expenses: finalExpenses,
      status,
      sale_date: saleDate.trim() || (status !== 'active' ? new Date().toISOString().substring(0, 10) : null),
      sale_amount: cleanSaleAmount,
      notes: notes.trim() || null,
    };

    const res = editingProject
      ? await updateClubProject(editingProject.id, payload)
      : await addClubProject(payload);

    setSaving(false);
    if (res.success) {
      setFeedback({
        type: 'success',
        text: editingProject
          ? 'Project details & Profit/Loss updated! Club fund recalculated.'
          : 'New club investment project saved and published!',
      });
      closeTimerRef.current = window.setTimeout(() => {
        onClose();
      }, 950);
    } else {
      setFeedback({ type: 'error', text: res.error || 'Failed to save project.' });
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingProject ? 'Edit Club Project & P&L' : 'Add New Club Investment / Purchase'}
      subtitle="Record asset purchase, additional project costs & sale returns for club fund reconciliation"
      icon={<Briefcase className="w-4 h-4" />}
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5 text-xs">
        {/* Live Treasury Context Banner */}
        <div className="p-3 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums">
          <span className="text-[#4E5E78] dark:text-[#9BB0CD]">
            Club Available: <strong className="text-[#0369A1] dark:text-[#38BDF8]">{formatBDT(netClubAvailableBalance)}</strong>
          </span>
          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <span className="text-[#4E5E78] dark:text-slate-300">
              Cash: <strong className="text-[#92600A] dark:text-[#F0C56E]">{formatBDT(cashInHandBalance)}</strong>
            </span>
            <span className="text-[#4E5E78] dark:text-slate-300">
              Bank: <strong className="text-[#0F1B2E] dark:text-white">{formatBDT(currentBankBalance)}</strong>
            </span>
          </div>
        </div>

        {/* Section 1: Core Asset Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="sm:col-span-2">
            <label className="block font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1">
              Project / Asset Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. গরু পালন প্রজেক্ট ২০২৬ (২টি ষাঁড়) / Eid Cattle Investment"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-[#F3F6FC] text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ProjectCategory)}
              className="w-full px-3 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-[#F3F6FC] text-xs focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8] cursor-pointer"
            >
              {CATEGORIES.map((cat) => (
                <option
                  key={cat}
                  value={cat}
                  className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100"
                >
                  {PROJECT_CATEGORY_META[cat].label} — {PROJECT_CATEGORY_META[cat].bnLabel}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1">
              Quantity / Unit Label (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. 2 Cows / 15 Decimal Land / 1 Lot"
              value={quantityLabel}
              onChange={(e) => setQuantityLabel(e.target.value)}
              className="w-full px-3 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-[#F3F6FC] text-xs focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1">
              Purchase / Investment Date *
            </label>
            <input
              type="date"
              required
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              className="w-full px-3 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-[#F3F6FC] font-mono text-xs focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1">
              Initial Purchase Price (৳) *
            </label>
            <input
              type="number"
              required
              min={1}
              step="1"
              value={purchasePrice || ''}
              onChange={(e) => setPurchasePrice(Number(e.target.value))}
              placeholder="e.g. 85000"
              className="w-full px-3 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-[#F3F6FC] font-mono font-bold text-sm focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>
        </div>

        {/* Funding Source */}
        <div>
          <label className="block font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1.5">
            Funded From (Deduction Account)
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setFundingSource('cash')}
              className={`py-2.5 px-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                fundingSource === 'cash'
                  ? 'bg-[#D6AC62]/15 border-[#D6AC62] text-[#0F1B2E] dark:text-white'
                  : 'bg-[#EFF3F9] dark:bg-[#17243C] border-[#DFE6F0] dark:border-[#233452] text-[#4E5E78] dark:text-slate-300'
              }`}
            >
              <Wallet className="w-4 h-4 text-[#92600A] dark:text-[#F0C56E] shrink-0" />
              <div className="min-w-0">
                <span className="font-bold block truncate">Cash in Hand</span>
                <span className="text-[10px] font-mono opacity-80 block truncate">
                  {formatBDT(cashInHandBalance)}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFundingSource('bank')}
              className={`py-2.5 px-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                fundingSource === 'bank'
                  ? 'bg-[#1D4ED8]/15 border-[#1D4ED8] text-[#0F1B2E] dark:text-white'
                  : 'bg-[#EFF3F9] dark:bg-[#17243C] border-[#DFE6F0] dark:border-[#233452] text-[#4E5E78] dark:text-slate-300'
              }`}
            >
              <Landmark className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0" />
              <div className="min-w-0">
                <span className="font-bold block truncate">Sonali Bank A/C</span>
                <span className="text-[10px] font-mono opacity-80 block truncate">
                  {formatBDT(currentBankBalance)}
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* Image Upload OR Dynamic URL */}
        <div className="rounded-xl border border-[#DFE6F0] dark:border-[#233452] bg-[#EFF3F9]/60 dark:bg-[#17243C]/60 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="font-semibold text-[#0F1B2E] dark:text-slate-200 flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
              <span>Project Photo (Upload or Image Link)</span>
            </label>

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-[11px] font-bold cursor-pointer transition-colors">
              <Upload className="w-3 h-3" />
              <span>{uploadingImg ? 'Uploading...' : 'Upload Photo'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleImageFileSelect}
                className="hidden"
                disabled={uploadingImg}
              />
            </label>
          </div>

          <div className="flex items-center gap-2">
            <Link2 className="w-3.5 h-3.5 text-[#4E5E78] shrink-0" />
            <input
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="Or paste image URL (https://i.ibb.co/... / Google Drive link)"
              className="w-full px-3 py-2 bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono text-[11px] text-[#0F1B2E] dark:text-[#F3F6FC] focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>

          {imageUrl.trim() && (
            <div className="flex items-center gap-3 p-2 rounded-lg bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452]">
              <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#EFF3F9] dark:bg-[#17243C] flex items-center justify-center shrink-0">
                {renderableImg && !imgPreviewFailed ? (
                  <img
                    src={renderableImg}
                    alt="Project preview"
                    referrerPolicy="no-referrer"
                    onError={() => setImgPreviewFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImageIcon className="w-4 h-4 text-[#4E5E78]" />
                )}
              </div>
              <span className="text-[11px] text-[#4E5E78] dark:text-[#9BB0CD] truncate flex-1">
                {imgPreviewFailed
                  ? 'External link attached (preview unavailable)'
                  : 'Project photo attached and ready for Landing Page showcase'}
              </span>
              <button
                type="button"
                onClick={() => setImageUrl('')}
                className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline px-2 cursor-pointer"
              >
                Remove
              </button>
            </div>
          )}
        </div>

        {/* Description */}
        <div>
          <label className="block font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1">
            Project Description (Shown to Members &amp; Visitors)
          </label>
          <textarea
            rows={3}
            placeholder="প্রজেক্টের বিস্তারিত বিবরণ, ক্রয়ের স্থান, উদ্দেশ্য ও পরিচালনার তথ্য লিখুন..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-[#F3F6FC] text-xs leading-relaxed focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
          />
        </div>

        {/* Section 2: Additional Project Expenses (Feed, Vet, Transport, Labor, Maintenance) */}
        <div
          ref={expenseRef}
          className="rounded-xl border border-[#DFE6F0] dark:border-[#233452] p-3.5 space-y-3 bg-white/50 dark:bg-[#0D172B]/60"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-[#0F1B2E] dark:text-white text-xs">
                Additional Project Expenses (খাদ্য, চিকিৎসা, পরিবহন ও অন্যান্য খরচ)
              </h3>
              <p className="text-[11px] text-[#4E5E78] dark:text-[#9BB0CD]">
                Every extra expense adds to Total Investment and reduces Club Available Fund accurately.
              </p>
            </div>
            <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
              +{formatBDT(extraExpensesTotal)}
            </span>
          </div>

          {projectExpenses.length > 0 && (
            <div className="divide-y divide-[#DFE6F0] dark:divide-[#233452] border border-[#DFE6F0] dark:border-[#233452] rounded-xl overflow-hidden bg-white dark:bg-[#111B2E]">
              {projectExpenses.map((exp) => (
                <div
                  key={exp.id}
                  className="px-3 py-2 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-[#0F1B2E] dark:text-slate-100 block truncate">
                      {exp.title}
                    </span>
                    <span className="text-[10px] font-mono text-[#4E5E78] dark:text-[#9BB0CD]">
                      {exp.date}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                      {formatBDT(exp.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveExtraExpense(exp.id)}
                      className="p-1 text-[#4E5E78] hover:text-rose-600 rounded cursor-pointer"
                      aria-label="Remove project expense"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quick Inline Add Expense Row */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
            <input
              type="text"
              placeholder="Expense item (e.g. খড় ও ভুষি / Vet)"
              value={newExpTitle}
              onChange={(e) => setNewExpTitle(e.target.value)}
              className="sm:col-span-5 px-3 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-lg text-xs text-[#0F1B2E] dark:text-[#F3F6FC]"
            />
            <input
              type="number"
              min={1}
              placeholder="Amount ৳"
              value={newExpAmount}
              onChange={(e) => setNewExpAmount(e.target.value)}
              className="sm:col-span-3 px-3 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-lg font-mono text-xs text-[#0F1B2E] dark:text-[#F3F6FC]"
            />
            <input
              type="date"
              value={newExpDate}
              onChange={(e) => setNewExpDate(e.target.value)}
              className="sm:col-span-2 px-2 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-lg font-mono text-[11px] text-[#0F1B2E] dark:text-[#F3F6FC]"
            />
            <button
              type="button"
              onClick={handleAddExtraExpense}
              className="sm:col-span-2 py-2 px-2.5 bg-[#0F1B33] hover:bg-[#18294A] dark:bg-[#1D4ED8] dark:hover:bg-[#1E40AF] text-white font-bold rounded-lg text-[11px] flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Cost</span>
            </button>
          </div>
        </div>

        {/* Section 3: Status & Sale / Profit-Loss Realization */}
        <div
          ref={settlementRef}
          className="rounded-xl border border-[#DFE6F0] dark:border-[#233452] p-3.5 space-y-3.5 bg-[#EFF3F9]/50 dark:bg-[#17243C]/45"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-[#0F1B2E] dark:text-white text-xs">
                Status &amp; Sale / Profit-Loss Settlement (বিক্রয় ও লাভ-ক্ষতি হিসাব)
              </h3>
              <p className="text-[11px] text-[#4E5E78] dark:text-[#9BB0CD]">
                Keep &quot;Active / Running&quot; while ongoing, or select Sold / Completed / Loss when sold.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1">
                Project Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="w-full px-3 py-2 bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-[#F3F6FC] text-xs font-semibold cursor-pointer"
              >
                {STATUSES.map((st) => (
                  <option
                    key={st}
                    value={st}
                    className="bg-white text-[#0F1B2E] dark:bg-[#111B2E] dark:text-slate-100"
                  >
                    {PROJECT_STATUS_META[st].label} ({PROJECT_STATUS_META[st].bnLabel})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1">
                Sale / Return Amount (৳)
              </label>
              <input
                type="number"
                min={0}
                step="1"
                value={saleAmount || ''}
                onChange={(e) => setSaleAmount(Number(e.target.value))}
                placeholder="0 while ongoing"
                className="w-full px-3 py-2 bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono font-bold text-xs text-[#0F1B2E] dark:text-[#F3F6FC]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1">
                Sale / Settlement Date
              </label>
              <input
                type="date"
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono text-xs text-[#0F1B2E] dark:text-[#F3F6FC]"
              />
            </div>
          </div>

          {cleanSaleAmount > 0 && (
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[11px] font-semibold text-[#0F1B2E] dark:text-slate-300">
                  Sale Proceeds Credited To:
                </span>
                <div className="flex items-center gap-2">
                  {(['cash', 'bank'] as const).map((dest) => (
                    <button
                      key={dest}
                      type="button"
                      onClick={() => setReturnDestination(dest)}
                      className={`px-3 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        returnDestination === dest
                          ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                          : 'bg-white dark:bg-[#111B2E] text-[#4E5E78] dark:text-slate-300 border-[#DFE6F0] dark:border-[#233452]'
                      }`}
                    >
                      {dest === 'cash' ? 'Cash in Hand' : 'Sonali Bank A/C'}
                    </button>
                  ))}
                </div>
              </div>

              {status === 'active' && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#D6AC62]/15 border border-[#D6AC62]/40 text-[11px] text-[#92600A] dark:text-[#F0C56E]">
                  <span>
                    Status is still &quot;Active / Running&quot;. Partial proceeds offset active capital; mark as Sold or Loss to finalize Net Profit/Loss.
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setStatus(cleanSaleAmount >= totalInvestedCost ? 'sold' : 'loss')
                    }
                    className="px-2.5 py-1 rounded-md bg-[#0F1B33] text-white dark:bg-[#1D4ED8] font-bold text-[10px] cursor-pointer whitespace-nowrap"
                  >
                    Mark as {cleanSaleAmount >= totalInvestedCost ? 'Sold' : 'Loss'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Live Financial Summary Box */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[#DFE6F0] dark:border-[#233452] font-mono tabular-nums">
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452]">
              <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                Total Project Cost (Purchase + Expenses)
              </span>
              <span className="text-sm font-extrabold text-[#0F1B33] dark:text-white">
                {formatBDT(totalInvestedCost)}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452]">
              <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                Sale / Return Revenue
              </span>
              <span className="text-sm font-extrabold text-[#0369A1] dark:text-[#38BDF8]">
                {formatBDT(cleanSaleAmount)}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452]">
              <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                {isSettled ? 'Realized Net Profit / Loss' : 'Active Capital Invested'}
              </span>
              {isSettled ? (
                <span
                  className={`text-sm font-extrabold inline-flex items-center gap-1 ${
                    projectedPL >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {projectedPL >= 0 ? (
                    <TrendingUp className="w-3.5 h-3.5" />
                  ) : (
                    <TrendingDown className="w-3.5 h-3.5" />
                  )}
                  {projectedPL >= 0 ? `+${formatBDT(projectedPL)}` : `-${formatBDT(Math.abs(projectedPL))}`}
                </span>
              ) : (
                <span className="text-sm font-extrabold text-[#92600A] dark:text-[#F0C56E]">
                  -{formatBDT(totalInvestedCost)} deployed
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Optional Admin Notes */}
        <div>
          <label className="block font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1">
            Internal / Audit Notes (Optional)
          </label>
          <input
            type="text"
            placeholder="Vendor name, caretaker details, market name..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-[#F3F6FC] text-xs"
          />
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                : 'bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[#4E5E78] hover:text-[#0F1B2E] dark:hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || uploadingImg || feedback?.type === 'success'}
            className="px-5 py-2.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold rounded-xl text-xs shadow-xs cursor-pointer disabled:opacity-50 transition-colors"
          >
            {saving
              ? 'Saving Project...'
              : editingProject
              ? 'Save Project Updates'
              : 'Publish Project'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
