import React, { useEffect, useState } from 'react';
import { Modal } from './ui/Modal';
import {
  downloadDynamicJoinFormPdf,
  downloadDynamicJoinFormPng,
  downloadJoinFormPdf,
  JOIN_FORM_PAGE_1_URL,
  JOIN_FORM_PAGE_2_URL,
  printDynamicJoinForm,
  renderDynamicJoinFormPageCanvas,
  triggerImageDownload,
} from '../utils/joinFormPdf';
import {
  fetchClubFormConfigRemote,
  loadClubFormConfig,
  resetClubFormConfig,
  saveClubFormConfig,
  toBengaliNumber,
} from '../utils/clubConfigStore';
import {
  ClubFormConfig,
  CommitteeSignatory,
  DynamicFormField,
  DynamicRuleClause,
} from '../types';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileImage,
  FileText,
  Loader2,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';

interface JoinFormModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ModalTab = 'preview' | 'edit' | 'scan';

export const JoinFormModal: React.FC<JoinFormModalProps> = ({ isOpen, onClose }) => {
  const [tab, setTab] = useState<ModalTab>('preview');
  const [config, setConfig] = useState<ClubFormConfig>(() => loadClubFormConfig());
  const [previewUrls, setPreviewUrls] = useState<{ p1: string; p2: string }>({ p1: '', p2: '' });
  const [activePage, setActivePage] = useState<'all' | 'page1' | 'page2'>('all');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);
    void fetchClubFormConfigRemote().then((loaded) => setConfig(loaded));
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || tab !== 'preview') return;
    let active = true;
    const render = async () => {
      if (typeof document !== 'undefined' && document.fonts?.ready) {
        try {
          await document.fonts.ready;
        } catch {
          // ignore
        }
      }
      if (!active) return;
      const p1 = renderDynamicJoinFormPageCanvas(config, 1).toDataURL('image/png');
      const p2 = renderDynamicJoinFormPageCanvas(config, 2).toDataURL('image/png');
      setPreviewUrls({ p1, p2 });
    };
    void render();
    return () => {
      active = false;
    };
  }, [isOpen, tab, config]);

  const handleSaveConfig = async () => {
    if (saving) return;
    setSaving(true);
    setFeedback(null);
    const res = await saveClubFormConfig(config);
    setConfig(res.config);
    setSaving(false);
    setFeedback({
      type: res.error && !res.syncedRemote ? 'success' : 'success',
      text: res.syncedRemote
        ? 'Dynamic form, rules & committee leadership saved and synced across devices!'
        : res.error || 'Saved locally! Future PDF downloads & Constitution now reflect your changes.',
    });
  };

  const handleResetDefaults = async () => {
    const fresh = await resetClubFormConfig();
    setConfig(fresh);
    setFeedback({
      type: 'success',
      text: 'Restored official Bondhon 2017 default form, all 12 rules (including ৳250 fee), and committee.',
    });
  };

  const handleDownloadDynamicPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    setFeedback(null);
    try {
      await downloadDynamicJoinFormPdf(config);
      setFeedback({
        type: 'success',
        text: 'Dynamic 2-page PDF downloaded with your latest fields, rules & leadership!',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to generate PDF.',
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadOriginalPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    setFeedback(null);
    try {
      await downloadJoinFormPdf();
      setFeedback({ type: 'success', text: 'Original scanned 2-page PDF downloaded!' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to generate scanned PDF.',
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const updateField = (id: string, patch: Partial<DynamicFormField>) => {
    setConfig((prev) => ({
      ...prev,
      formFields: prev.formFields.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    }));
  };

  const addField = () => {
    setConfig((prev) => ({
      ...prev,
      formFields: [
        ...prev.formFields,
        {
          id: `f_${Date.now()}`,
          label: `${toBengaliNumber(prev.formFields.length + 1)}. নতুন তথ্য`,
          subLabel: '',
          width: 'full',
        },
      ],
    }));
  };

  const removeField = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      formFields: prev.formFields.filter((f) => f.id !== id),
    }));
  };

  const updateRule = (id: string, patch: Partial<DynamicRuleClause>) => {
    setConfig((prev) => ({
      ...prev,
      ruleClauses: prev.ruleClauses.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const addRule = () => {
    setConfig((prev) => {
      const nextNum = prev.ruleClauses.length + 1;
      return {
        ...prev,
        ruleClauses: [
          ...prev.ruleClauses,
          {
            id: `r_${Date.now()}`,
            number: String(nextNum),
            bnNumber: toBengaliNumber(nextNum),
            title: 'নতুন বিধিমালা',
            body: '',
          },
        ],
      };
    });
  };

  const removeRule = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      ruleClauses: prev.ruleClauses
        .filter((r) => r.id !== id)
        .map((r, idx) => ({
          ...r,
          number: String(idx + 1),
          bnNumber: toBengaliNumber(idx + 1),
        })),
    }));
  };

  const updateSignatory = (id: string, patch: Partial<CommitteeSignatory>) => {
    setConfig((prev) => ({
      ...prev,
      signatories: prev.signatories.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const addSignatory = () => {
    setConfig((prev) => ({
      ...prev,
      signatories: [
        ...prev.signatories,
        { id: `sig_${Date.now()}`, name: 'নতুন নাম', role: 'পদবি' },
      ],
    }));
  };

  const removeSignatory = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      signatories: prev.signatories.filter((s) => s.id !== id),
    }));
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Member Join Form (সদস্য ভর্তি ফর্ম)"
      subtitle="Edit form fields, rules, and committee leadership — export print-ready PDF or PNG"
      icon={<FileText className="w-4 h-4" />}
      maxWidthClass="max-w-5xl"
    >
      <div className="space-y-4">
        {/* Top Tabs + Primary Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[#DFE6F0] dark:border-[#233452]">
          <div className="inline-flex items-center p-1 bg-[#EFF3F9] dark:bg-[#09101D] border border-[#DFE6F0] dark:border-[#233452] rounded-xl self-start max-w-full overflow-x-auto">
            <button
              type="button"
              onClick={() => setTab('preview')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'preview'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B33] dark:hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Dynamic Preview</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('edit')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'edit'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B33] dark:hover:text-white'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Form &amp; Committee</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('scan')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'scan'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B33] dark:hover:text-white'
              }`}
            >
              <FileImage className="w-3.5 h-3.5" />
              <span>Original Scan</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {tab === 'edit' ? (
              <>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-white dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] text-[#4E5E78] dark:text-slate-300 hover:border-amber-500 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Defaults</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveConfig}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => printDynamicJoinForm(config)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-white dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B2E] dark:text-slate-100 hover:border-[#1D4ED8] cursor-pointer transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={tab === 'scan' ? handleDownloadOriginalPdf : handleDownloadDynamicPdf}
                  disabled={downloadingPdf}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {downloadingPdf ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {downloadingPdf
                      ? 'Generating PDF...'
                      : tab === 'scan'
                        ? 'Download Original PDF'
                        : 'Download Dynamic PDF'}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>

        {feedback && (
          <div
            className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
              feedback.type === 'success'
                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                : 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* TAB 1: LIVE DYNAMIC PREVIEW */}
        {tab === 'preview' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap items-center gap-1.5 text-xs">
                {(['all', 'page1', 'page2'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setActivePage(p)}
                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
                      activePage === p
                        ? 'bg-[#1D4ED8]/15 text-[#1D4ED8] dark:text-[#60A5FA]'
                        : 'text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B33] dark:hover:text-white'
                    }`}
                  >
                    {p === 'all' ? 'Both Pages' : p === 'page1' ? 'Page 1 (Form)' : 'Page 2 (Rules)'}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[#4E5E78] dark:text-[#9BB0CD]">
                Auto-renders Bengali typography into print-ready A4 PDF
              </span>
            </div>

            <div
              className={`grid gap-4 max-h-[60vh] overflow-y-auto pr-1 ${
                activePage === 'all' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 max-w-2xl mx-auto'
              }`}
            >
              {(activePage === 'all' || activePage === 'page1') && (
                <div className="rounded-2xl border border-[#DFE6F0] dark:border-[#233452] overflow-hidden bg-white">
                  <div className="px-3.5 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border-b border-[#DFE6F0] dark:border-[#233452] flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F1B33] dark:text-white">
                      Page 1 — {config.formTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => void downloadDynamicJoinFormPng(config, 1)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>PNG</span>
                    </button>
                  </div>
                  {previewUrls.p1 ? (
                    <img src={previewUrls.p1} alt="Dynamic Join Form Page 1" className="w-full h-auto bg-white" />
                  ) : (
                    <div className="py-24 flex items-center justify-center text-xs text-slate-400">
                      <Loader2 className="w-4 h-4 animate-spin mr-2" /> Rendering preview...
                    </div>
                  )}
                </div>
              )}

              {(activePage === 'all' || activePage === 'page2') && (
                <div className="rounded-2xl border border-[#DFE6F0] dark:border-[#233452] overflow-hidden bg-white">
                  <div className="px-3.5 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border-b border-[#DFE6F0] dark:border-[#233452] flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F1B33] dark:text-white">
                      Page 2 — {config.rulesTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => void downloadDynamicJoinFormPng(config, 2)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>PNG</span>
                    </button>
                  </div>
                  {previewUrls.p2 ? (
                    <img src={previewUrls.p2} alt="Dynamic Join Form Page 2" className="w-full h-auto bg-white" />
                  ) : (
                    <div className="py-24 flex items-center justify-center text-xs text-slate-400">
                      <Loader2 className="w-4 h-4 animate-spin mr-2" /> Rendering preview...
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: EDIT FORM FIELDS, RULES & COMMITTEE LEADERSHIP */}
        {tab === 'edit' && (
          <div className="space-y-6 max-h-[62vh] overflow-y-auto pr-1">
            {/* Club Identity & Policy Numbers */}
            <section className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
                Club Header &amp; Key Policies
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">Club Name</span>
                  <input
                    value={config.clubName}
                    onChange={(e) => setConfig({ ...config, clubName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0B1221] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B33] dark:text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">Subtitle / Motto</span>
                  <input
                    value={config.clubSubtitle}
                    onChange={(e) => setConfig({ ...config, clubSubtitle: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0B1221] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B33] dark:text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">Address</span>
                  <input
                    value={config.address}
                    onChange={(e) => setConfig({ ...config, address: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0B1221] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B33] dark:text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">Admission / Name Fee (৳)</span>
                  <input
                    type="number"
                    min={0}
                    value={config.admissionFeePerShare}
                    onChange={(e) => setConfig({ ...config, admissionFeePerShare: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-white dark:bg-[#0B1221] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B33] dark:text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">Monthly Share Fee (৳)</span>
                  <input
                    type="number"
                    min={0}
                    value={config.monthlyFeePerShare}
                    onChange={(e) => setConfig({ ...config, monthlyFeePerShare: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-white dark:bg-[#0B1221] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B33] dark:text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">Late Fine / Share (৳)</span>
                  <input
                    type="number"
                    min={0}
                    value={config.lateFinePerShare}
                    onChange={(e) => setConfig({ ...config, lateFinePerShare: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-white dark:bg-[#0B1221] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B33] dark:text-white"
                  />
                </label>
              </div>
            </section>

            {/* Committee Leadership Signatories */}
            <section className="space-y-3 pt-4 border-t border-[#DFE6F0] dark:border-[#233452]">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#92600A] dark:text-[#F0C56E]">
                  Committee Leadership
                </h3>
                <button
                  type="button"
                  onClick={addSignatory}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#1D4ED8] dark:text-[#60A5FA] bg-[#1D4ED8]/10 hover:bg-[#1D4ED8]/20 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Signatory
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {config.signatories.map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-xl bg-[#EFF3F9] dark:bg-[#0B1221] border border-[#DFE6F0] dark:border-[#233452] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        value={s.role}
                        onChange={(e) => updateSignatory(s.id, { role: e.target.value })}
                        placeholder="পদবি (যেমন: সভাপতি)"
                        className="flex-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B33] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => removeSignatory(s.id)}
                        aria-label="Remove signatory"
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      value={s.name}
                      onChange={(e) => updateSignatory(s.id, { name: e.target.value })}
                      placeholder="নাম"
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B33] dark:text-white"
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* Page 1 Dynamic Form Fields */}
            <section className="space-y-3 pt-4 border-t border-[#DFE6F0] dark:border-[#233452]">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
                  Page 1 — Admission Form Fields ({config.formFields.length})
                </h3>
                <button
                  type="button"
                  onClick={addField}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#1D4ED8] dark:text-[#60A5FA] bg-[#1D4ED8]/10 hover:bg-[#1D4ED8]/20 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Field
                </button>
              </div>
              <div className="space-y-2">
                {config.formFields.map((f) => (
                  <div
                    key={f.id}
                    className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-[#EFF3F9] dark:bg-[#0B1221] border border-[#DFE6F0] dark:border-[#233452]"
                  >
                    <input
                      value={f.label}
                      onChange={(e) => updateField(f.id, { label: e.target.value })}
                      placeholder="Field label"
                      className="col-span-12 sm:col-span-4 px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B33] dark:text-white"
                    />
                    <input
                      value={f.subLabel || ''}
                      onChange={(e) => updateField(f.id, { subLabel: e.target.value })}
                      placeholder="Optional hint / sub-fields"
                      className="col-span-12 sm:col-span-5 px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B33] dark:text-white"
                    />
                    <select
                      value={f.width}
                      onChange={(e) => updateField(f.id, { width: e.target.value as 'full' | 'half' })}
                      className="col-span-9 sm:col-span-2 px-2 py-1.5 rounded-lg text-xs bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B33] dark:text-white"
                    >
                      <option value="full">Full Width</option>
                      <option value="half">Half Width</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => removeField(f.id)}
                      aria-label="Remove field"
                      className="col-span-3 sm:col-span-1 flex justify-center items-center p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
                  Declaration Text (অঙ্গীকারনামা)
                </span>
                <textarea
                  rows={3}
                  value={config.declarationText}
                  onChange={(e) => setConfig({ ...config, declarationText: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0B1221] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B33] dark:text-white"
                />
              </label>
            </section>

            {/* Page 2 Rules & Clauses */}
            <section className="space-y-3 pt-4 border-t border-[#DFE6F0] dark:border-[#233452]">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
                  Page 2 — Constitution &amp; Rules Clauses ({config.ruleClauses.length})
                </h3>
                <button
                  type="button"
                  onClick={addRule}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#1D4ED8] dark:text-[#60A5FA] bg-[#1D4ED8]/10 hover:bg-[#1D4ED8]/20 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Rule
                </button>
              </div>
              <div className="space-y-2.5">
                {config.ruleClauses.map((r) => (
                  <div
                    key={r.id}
                    className="p-3 rounded-xl bg-[#EFF3F9] dark:bg-[#0B1221] border border-[#DFE6F0] dark:border-[#233452] space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-[#1D4ED8]/15 text-[#1D4ED8] dark:text-[#60A5FA] text-xs font-bold flex items-center justify-center shrink-0">
                        {r.bnNumber}
                      </span>
                      <input
                        value={r.title}
                        onChange={(e) => updateRule(r.id, { title: e.target.value })}
                        placeholder="Rule Title"
                        className="flex-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B33] dark:text-white"
                      />
                      <select
                        value={r.highlight || ''}
                        onChange={(e) =>
                          updateRule(r.id, {
                            highlight: (e.target.value || undefined) as 'blue' | 'amber' | 'rose' | undefined,
                          })
                        }
                        className="px-2 py-1.5 rounded-lg text-xs bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B33] dark:text-white"
                      >
                        <option value="">Plain</option>
                        <option value="blue">Blue</option>
                        <option value="amber">Gold</option>
                        <option value="rose">Rose</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => removeRule(r.id)}
                        aria-label="Remove rule"
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={r.body}
                      onChange={(e) => updateRule(r.id, { body: e.target.value })}
                      placeholder="Rule body..."
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B33] dark:text-white"
                    />
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: ORIGINAL SCANNED COPIES */}
        {tab === 'scan' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[60vh] overflow-y-auto pr-1">
            <div className="rounded-2xl border border-[#DFE6F0] dark:border-[#233452] overflow-hidden bg-white">
              <div className="px-3.5 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border-b border-[#DFE6F0] dark:border-[#233452] flex items-center justify-between">
                <span className="text-xs font-bold text-[#0F1B33] dark:text-white">Original Scan — Page 1</span>
                <button
                  type="button"
                  onClick={() => triggerImageDownload(JOIN_FORM_PAGE_1_URL, 'Bondhon_2017_Join_Form_Page_1.jpg')}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline cursor-pointer"
                >
                  <Download className="w-3 h-3" /> JPG
                </button>
              </div>
              <img src={JOIN_FORM_PAGE_1_URL} alt="Original Scan Page 1" className="w-full h-auto bg-white" />
            </div>
            <div className="rounded-2xl border border-[#DFE6F0] dark:border-[#233452] overflow-hidden bg-white">
              <div className="px-3.5 py-2 bg-[#EFF3F9] dark:bg-[#17243C] border-b border-[#DFE6F0] dark:border-[#233452] flex items-center justify-between">
                <span className="text-xs font-bold text-[#0F1B33] dark:text-white">Original Scan — Page 2</span>
                <button
                  type="button"
                  onClick={() => triggerImageDownload(JOIN_FORM_PAGE_2_URL, 'Bondhon_2017_Join_Form_Page_2.jpg')}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline cursor-pointer"
                >
                  <Download className="w-3 h-3" /> JPG
                </button>
              </div>
              <img src={JOIN_FORM_PAGE_2_URL} alt="Original Scan Page 2" className="w-full h-auto bg-white" />
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
