import React, { useEffect, useState, useCallback } from 'react';
import { useClubData } from '../../hooks/useClubData';
import { useAuth } from '../../hooks/useAuth';
import { MfaFactorSummary } from '../../contexts/AuthContext';
import { SettingsDataCharts } from '../../components/AdminPageCharts';
import { PageTransition } from '../../components/ui/MotionPrimitives';
import {
  getSupabaseCredentials,
  saveCustomSupabaseCredentials,
  clearCustomSupabaseCredentials,
  testSupabaseConnection,
} from '../../services/supabase/client';
import {
  Settings as SettingsIcon,
  Database,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Download,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  KeyRound,
  Trash2,
} from 'lucide-react';

export const AdminSettings: React.FC = () => {
  const {
    defaultDueAmount,
    setDefaultDueAmount,
    members,
    monthlyDues,
    bankDeposits,
    clubExpenses,
    clubProjects,
    auditLogs,
    resetDemoData,
    refreshData,
  } = useClubData();
  const {
    isConfigured,
    isAdmin,
    getMfaFactors,
    enrollTotpMfa,
    verifyTotpMfa,
    unenrollTotpMfa,
  } = useAuth();

  const currentCreds = getSupabaseCredentials();
  const [supabaseUrl, setSupabaseUrl] = useState(currentCreds.url);
  const [supabaseAnonKey, setSupabaseAnonKey] = useState(currentCreds.anonKey);
  const [savingCreds, setSavingCreds] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [showAdvancedDb, setShowAdvancedDb] = useState(false);

  const [amountInput, setAmountInput] = useState(defaultDueAmount);
  const [clubEmail, setClubEmail] = useState('contact@bondhon2017.org');
  const [clubPhone, setClubPhone] = useState('+880 1711-223344');
  const [clubAddress, setClubAddress] = useState('চরচান্দা খাসমহল বাজার');
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Two-step reset safeguard
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // Admin MFA (TOTP) state
  const [mfaFactors, setMfaFactors] = useState<MfaFactorSummary[]>([]);
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaQr, setMfaQr] = useState<string | null>(null);
  const [mfaSecret, setMfaSecret] = useState<string | null>(null);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaFeedback, setMfaFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadMfaFactors = useCallback(async () => {
    if (!isConfigured) return;
    setMfaLoading(true);
    const res = await getMfaFactors();
    setMfaFactors(res.factors);
    setMfaLoading(false);
  }, [isConfigured, getMfaFactors]);

  useEffect(() => {
    if (isAdmin && isConfigured) {
      void loadMfaFactors();
    }
  }, [isAdmin, isConfigured, loadMfaFactors]);

  const handleSaveClubSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setDefaultDueAmount(amountInput);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCreds(true);
    setTestResult(null);

    try {
      saveCustomSupabaseCredentials(supabaseUrl, supabaseAnonKey);
      const test = await testSupabaseConnection();
      setTestResult(test);
      if (test.success) {
        await refreshData();
      }
    } catch (err: unknown) {
      setTestResult({
        success: false,
        message: err instanceof Error ? err.message : 'Invalid Supabase configuration.',
      });
    } finally {
      setSavingCreds(false);
    }
  };

  const handleClearCredentials = () => {
    clearCustomSupabaseCredentials();
    setSupabaseUrl('');
    setSupabaseAnonKey('');
    setTestResult(null);
  };

  const handleTestConnection = async () => {
    setSavingCreds(true);
    const test = await testSupabaseConnection();
    setTestResult(test);
    setSavingCreds(false);
  };

  const handleDownloadJsonBackup = () => {
    const backupData = {
      club_name: 'Bondhon 2017 (বন্ধুত্ব সমবায় সমিতি)',
      backup_scope: 'client_snapshot_public_and_loaded_tables',
      backup_timestamp: new Date().toISOString(),
      currency: 'BDT (৳)',
      note: 'For full disaster recovery including Auth users, RLS policies, and storage files, run Supabase automated backups or pg_dump.',
      members,
      monthly_dues: monthlyDues,
      bank_deposits: bankDeposits,
      club_expenses: clubExpenses,
      club_projects: clubProjects,
      audit_logs: auditLogs,
    };

    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute('href', dataStr);
    dlAnchorElem.setAttribute(
      'download',
      `Bondhon_2017_Snapshot_${new Date().toISOString().substring(0, 10)}.json`
    );
    dlAnchorElem.click();
  };

  const handleStartMfaEnrollment = async () => {
    setMfaFeedback(null);
    setMfaLoading(true);
    const res = await enrollTotpMfa('Bondhon 2017 Admin');
    setMfaLoading(false);
    if (!res.success || !res.factorId) {
      setMfaFeedback({ type: 'error', text: res.error || 'Could not start authenticator setup.' });
      return;
    }
    setMfaFactorId(res.factorId);
    setMfaQr(res.qrCode || null);
    setMfaSecret(res.secret || null);
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaFactorId) return;
    setMfaLoading(true);
    setMfaFeedback(null);
    const res = await verifyTotpMfa(mfaFactorId, mfaCode);
    setMfaLoading(false);
    if (!res.success) {
      setMfaFeedback({ type: 'error', text: res.error || 'Verification code invalid.' });
      return;
    }
    setMfaQr(null);
    setMfaSecret(null);
    setMfaFactorId(null);
    setMfaCode('');
    setMfaFeedback({ type: 'success', text: 'Two-factor authentication is now enabled!' });
    await loadMfaFactors();
  };

  const handleRemoveMfa = async (factorId: string) => {
    setMfaLoading(true);
    setMfaFeedback(null);
    const res = await unenrollTotpMfa(factorId);
    setMfaLoading(false);
    if (!res.success) {
      setMfaFeedback({ type: 'error', text: res.error || 'Failed to remove authenticator.' });
      return;
    }
    setMfaFeedback({ type: 'success', text: 'Authenticator removed from this account.' });
    await loadMfaFactors();
  };

  if (!isAdmin) return null;

  return (
    <PageTransition className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="pb-4 border-b border-[#DFE6F0] dark:border-[#233452]">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F1B2E] dark:text-slate-100 flex items-center gap-2.5">
          <SettingsIcon className="w-6 h-6 text-[#1D4ED8] dark:text-[#60A5FA]" />
          <span>Club Administration Settings</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#4E5E78] dark:text-slate-400 mt-0.5">
          Configure monthly contribution rates, administrator 2FA security, and data backups
        </p>
      </div>

      {/* Digital Charts: Database Footprint */}
      <SettingsDataCharts
        membersCount={members.length}
        duesCount={monthlyDues.length}
        bankCount={bankDeposits.length}
        expensesCount={clubExpenses.length}
        projectsCount={clubProjects.length}
      />

      {/* SECTION 1: Club Contact & Default Contribution */}
      <div className="surface-card rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="text-sm font-bold text-[#0F1B2E] dark:text-slate-100">
            Club Details &amp; Monthly Fee
          </h2>
          <p className="text-xs text-[#4E5E78] dark:text-slate-400">
            Standard monthly contribution per share (BDT ৳)
          </p>
        </div>

        <form onSubmit={handleSaveClubSettings} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                Club Name
              </label>
              <input
                type="text"
                disabled
                value="বন্ধুত্ব সমবায় সমিতি (Bondhon 2017)"
                className="w-full px-3 py-2 text-sm bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-bold text-[#0F1B2E] dark:text-slate-200 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                Monthly Fee Per Share / Name (BDT ৳)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2 text-sm font-bold text-[#4E5E78]">৳</span>
                <input
                  type="number"
                  min={100}
                  step={50}
                  value={amountInput}
                  onChange={(e) => setAmountInput(Number(e.target.value))}
                  className="w-full pl-8 pr-3 py-2 text-sm bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono tabular-nums font-bold text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                Official Contact Email
              </label>
              <input
                type="email"
                value={clubEmail}
                onChange={(e) => setClubEmail(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                Treasurer Contact Number
              </label>
              <input
                type="text"
                value={clubPhone}
                onChange={(e) => setClubPhone(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                Office Location
              </label>
              <input
                type="text"
                value={clubAddress}
                onChange={(e) => setClubAddress(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {saveSuccess ? (
              <span className="text-xs text-[#1D4ED8] dark:text-[#60A5FA] font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Settings saved successfully
              </span>
            ) : (
              <span />
            )}

            <button
              type="submit"
              className="w-full sm:w-auto min-h-[40px] px-4 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl shadow-2xs cursor-pointer transition-colors whitespace-nowrap"
            >
              Save Club Settings
            </button>
          </div>
        </form>
      </div>

      {/* SECTION 2: Admin Two-Factor Authentication (MFA / TOTP) */}
      <div className="surface-card rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#0F1B2E] dark:text-slate-100 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#D6AC62]" />
              <span>Administrator Two-Factor Authentication (TOTP MFA)</span>
            </h2>
            <p className="text-xs text-[#4E5E78] dark:text-slate-400 mt-0.5">
              Protect the treasurer console with Google Authenticator, Authy, or 1Password
            </p>
          </div>
          {!mfaQr && isConfigured && (
            <button
              type="button"
              disabled={mfaLoading}
              onClick={handleStartMfaEnrollment}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Enable Authenticator</span>
            </button>
          )}
        </div>

        {mfaFeedback && (
          <div
            className={`p-3 rounded-xl text-xs border flex items-center gap-2 ${
              mfaFeedback.type === 'success'
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30'
            }`}
          >
            {mfaFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{mfaFeedback.text}</span>
          </div>
        )}

        {mfaQr && (
          <form
            onSubmit={handleVerifyMfa}
            className="p-4 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] space-y-3"
          >
            <p className="text-xs text-[#0F1B2E] dark:text-slate-200 font-medium">
              1. Scan this QR code in your authenticator app, then enter the 6-digit code below.
            </p>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <img
                src={mfaQr}
                alt="TOTP MFA QR code"
                className="w-36 h-36 rounded-xl bg-white p-2 border border-[#DFE6F0]"
              />
              <div className="space-y-2 text-xs flex-1 min-w-0">
                {mfaSecret && (
                  <div>
                    <span className="text-[#4E5E78] dark:text-slate-400 block">Manual setup key:</span>
                    <code className="font-mono text-[11px] bg-white dark:bg-[#0C1528] px-2 py-1 rounded-lg border border-[#DFE6F0] dark:border-[#233452] break-all inline-block">
                      {mfaSecret}
                    </code>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="123456"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-32 px-3 py-2 text-sm font-mono tracking-widest bg-white dark:bg-[#0C1528] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={mfaLoading || mfaCode.length !== 6}
                    className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl cursor-pointer"
                  >
                    Verify &amp; Activate
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMfaQr(null);
                      setMfaSecret(null);
                      setMfaFactorId(null);
                      setMfaCode('');
                    }}
                    className="px-3 py-2 text-xs text-[#4E5E78] dark:text-slate-400 hover:underline cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        {mfaFactors.length > 0 && (
          <div className="divide-y divide-[#DFE6F0] dark:divide-[#233452] border border-[#DFE6F0] dark:border-[#233452] rounded-xl overflow-hidden">
            {mfaFactors.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs bg-white dark:bg-[#111B2E]"
              >
                <div>
                  <span className="font-semibold text-[#0F1B2E] dark:text-slate-100">
                    {f.friendlyName || 'Authenticator App'}
                  </span>
                  <span className="ml-2 text-[10px] uppercase font-mono text-emerald-600 dark:text-emerald-400">
                    {f.status}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={mfaLoading}
                  onClick={() => handleRemoveMfa(f.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 3: Data Backups */}
      <div className="surface-card rounded-2xl p-4 sm:p-6 space-y-3">
        <h2 className="text-sm font-bold text-[#0F1B2E] dark:text-slate-100 flex items-center gap-2">
          <Download className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
          <span>Financial Records Snapshot Backup &amp; Reset</span>
        </h2>
        <p className="text-xs text-[#4E5E78] dark:text-slate-400 leading-relaxed">
          Export a browser-side JSON snapshot of loaded club records ({members.length} members,{' '}
          {monthlyDues.length} dues, {bankDeposits.length} bank entries, {clubExpenses.length}{' '}
          expenses, {clubProjects.length} projects, {auditLogs.length} audit logs). For full
          disaster recovery including Auth accounts, RLS policies, and uploaded storage images,
          enable automated daily backups inside the Supabase Dashboard or run <code className="font-mono">pg_dump</code>.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            onClick={handleDownloadJsonBackup}
            className="w-full sm:w-auto min-h-[40px] flex items-center justify-center sm:justify-start gap-1.5 px-4 py-2 text-xs font-semibold text-[#0F1B2E] dark:text-slate-200 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] hover:bg-slate-200/70 dark:hover:bg-[#18294A] rounded-xl transition-colors cursor-pointer text-left sm:whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0" />
            <span>Download JSON Snapshot ({members.length} members · {monthlyDues.length} entries)</span>
          </button>

          {!confirmResetOpen ? (
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="w-full sm:w-auto min-h-[40px] flex items-center justify-center sm:justify-start gap-1.5 px-4 py-2 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl border border-rose-200 dark:border-rose-800/60 cursor-pointer transition-colors text-left sm:whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span>Reset Local Cache</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs">
              <span className="text-rose-700 dark:text-rose-300 font-semibold">
                Clear browser cache only (does not delete Supabase rows)?
              </span>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setConfirmResetOpen(false);
                }}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-2.5 py-1.5 text-[#4E5E78] dark:text-slate-300 hover:underline cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* SECTION 4: Collapsible Advanced Cloud Sync */}
      <div className="surface-card rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdvancedDb(!showAdvancedDb)}
          className="w-full p-5 flex items-center justify-between text-left hover:bg-[#EFF3F9]/70 dark:hover:bg-[#17243C]/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
            <div>
              <span className="text-sm font-bold text-[#0F1B2E] dark:text-slate-100 block">
                Cloud Storage &amp; Sync Configuration
              </span>
              <span className="text-[11px] text-[#4E5E78] dark:text-slate-400">
                {isConfigured ? 'Connected to Cloud Server' : 'Configured via environment'}
              </span>
            </div>
          </div>
          {showAdvancedDb ? (
            <ChevronUp className="w-4 h-4 text-[#4E5E78]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#4E5E78]" />
          )}
        </button>

        {showAdvancedDb && (
          <div className="p-6 pt-0 border-t border-[#DFE6F0] dark:border-[#233452] space-y-4">
            {testResult && (
              <div
                className={`mt-4 p-3.5 rounded-xl text-xs flex items-center gap-2 border ${
                  testResult.success
                    ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] border-[#1D4ED8]/25 dark:border-[#60A5FA]/35'
                    : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300'
                }`}
              >
                {testResult.success ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}

            <form onSubmit={handleSaveCredentials} className="space-y-4 text-xs mt-4">
              <div>
                <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                  Project Endpoint URL (HTTPS *.supabase.co only)
                </label>
                <input
                  type="url"
                  placeholder="https://xyzcompany.supabase.co"
                  value={supabaseUrl}
                  onChange={(e) => setSupabaseUrl(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#0F1B2E] dark:text-slate-200 mb-1.5">
                  Publishable / Anon Key (never enter a secret key)
                </label>
                <input
                  type="password"
                  placeholder="sb_publishable_..."
                  value={supabaseAnonKey}
                  onChange={(e) => setSupabaseAnonKey(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={savingCreds}
                    className="px-4 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl shadow-2xs cursor-pointer whitespace-nowrap"
                  >
                    {savingCreds ? 'Testing...' : 'Save & Test Connection'}
                  </button>

                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={savingCreds || !supabaseUrl}
                    className="px-3.5 py-2 text-xs font-semibold text-[#0F1B2E] dark:text-slate-200 bg-[#EFF3F9] hover:bg-slate-200/70 dark:bg-[#17243C] dark:hover:bg-[#18294A] border border-[#DFE6F0] dark:border-[#233452] rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    Verify Status
                  </button>
                </div>

                {supabaseUrl && (
                  <button
                    type="button"
                    onClick={handleClearCredentials}
                    className="text-xs text-rose-600 hover:underline cursor-pointer"
                  >
                    Reset to Default
                  </button>
                )}
              </div>
            </form>
          </div>
        )}
      </div>
    </PageTransition>
  );
};
