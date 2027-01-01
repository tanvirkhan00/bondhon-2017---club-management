import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useClubData } from '../../hooks/useClubData';
import { useAuth } from '../../hooks/useAuth';
import { BankDeposit, BankEntryType, ClubExpense } from '../../types';
import { formatBDT, formatDate } from '../../utils/formatters';
import { getProjectTotalCost } from '../../utils/projectAccounting';
import { downloadClubTablePdf } from '../../utils/reportPdfGenerator';
import { KpiSparkCard, FundFlowWaterfallChart } from '../../components/admin/analytics/DashboardAnalyticsWidgets';
import { SpotCard } from '../../components/admin/analytics/AnalyticsPrimitives';
import { useAdminRealtime } from '../../contexts/AdminRealtimeContext';
import { BankEntryModal } from '../../components/BankEntryModal';
import { ClubExpenseModal } from '../../components/ClubExpenseModal';
import { ProofImageModal, ProofImagePreviewTarget } from '../../components/ProofImageModal';
import { TreasuryAnalyticsCharts } from '../../components/AdminPageCharts';
import { PageTransition } from '../../components/ui/MotionPrimitives';
import {
  Landmark,
  Wallet,
  Receipt,
  TrendingUp,
  PlusCircle,
  Download,
  Edit2,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  Percent,
  CheckCircle2,
  Scale,
  Coins,
  Image as ImageIcon,
  Briefcase,
  AlertTriangle,
} from 'lucide-react';

const BANK_TYPE_LABELS: Record<BankEntryType, { label: string; isCredit: boolean; badge: string }> = {
  deposit: {
    label: 'Cash Deposit',
    isCredit: true,
    badge: 'bg-[#5B8DEF]/12 text-[#5B8DEF] border-[#5B8DEF]/30 border-[#5B8DEF]/35',
  },
  interest: {
    label: 'Bank Interest',
    isCredit: true,
    badge: 'bg-[#D6AC62]/15 text-[#D6AC62] border-[#D6AC62]/35',
  },
  charge: {
    label: 'Bank Charge / Fee',
    isCredit: false,
    badge: 'bg-rose-500/12 text-[#F06A6A] border-rose-500/30',
  },
  withdrawal: {
    label: 'Withdrawal',
    isCredit: false,
    badge: 'bg-sky-500/12 text-[#3DD6C6] border-sky-500/30',
  },
};

const EXPENSE_CATEGORY_LABELS: Record<string, string> = {
  account_opening: 'Account Opening',
  bank_charge: 'Bank Fee',
  operational: 'Operations',
  event: 'Meeting / Event',
  welfare: 'Welfare',
  other: 'Other',
};

type StatementEntryType = BankEntryType | 'bank_expense' | 'project_outflow' | 'project_return';

interface UnifiedBankRow {
  id: string;
  date: string;
  sortKey: string;
  kind: 'bank_entry' | 'bank_expense' | 'project_entry';
  entryType: StatementEntryType;
  label: string;
  note: string;
  refNo: string;
  signedAmount: number;
  runningBalance: number;
  rawBank?: BankDeposit;
  rawExpense?: ClubExpense;
}

export const AdminTreasury: React.FC = () => {
  const { canEditAdmin } = useAuth();
  const { pulsedKeys } = useAdminRealtime();
  const {
    monthlyDues,
    bankDeposits,
    clubExpenses,
    clubProjects,
    totalClubPrincipalCollected,
    totalClubFineCollected,
    totalAdmissionFees,
    totalClubCollected,
    totalBankDeposited,
    totalBankInterest,
    totalBankCharges,
    totalClubExpenses,
    totalProjectInvested,
    totalProjectRevenue,
    activeProjectsCapital,
    realizedProjectNetPL,
    netClubAvailableBalance,
    currentBankBalance,
    cashInHandBalance,
    bankDepositProgress,
    deleteBankDeposit,
    deleteClubExpense,
  } = useClubData();

  const [activeTab, setActiveTab] = useState<'bank' | 'club'>('bank');
  const [bankFilter, setBankFilter] = useState<'all' | StatementEntryType>('all');

  // Modals
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [bankModalDefaultType, setBankModalDefaultType] = useState<BankEntryType>('deposit');
  const [editingBank, setEditingBank] = useState<BankDeposit | null>(null);

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ClubExpense | null>(null);
  const [proofPreview, setProofPreview] = useState<ProofImagePreviewTarget | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Build chronological Sonali Bank Account Statement (including bank-paid club expenses)
  const bankStatementRows = useMemo<UnifiedBankRow[]>(() => {
    const combined: Omit<UnifiedBankRow, 'runningBalance'>[] = [];

    bankDeposits.forEach((b) => {
      const type = (b.entry_type || 'deposit') as BankEntryType;
      const amt = Number(b.amount || 0);
      const isCredit = type === 'deposit' || type === 'interest';
      combined.push({
        id: `bank-${b.id}`,
        date: (b.deposited_at || '').substring(0, 10),
        sortKey: `${(b.deposited_at || '').substring(0, 10)}_${b.created_at || ''}`,
        kind: 'bank_entry',
        entryType: type,
        label: BANK_TYPE_LABELS[type].label,
        note: b.notes || (type === 'deposit' ? 'Sonali Bank Deposit' : BANK_TYPE_LABELS[type].label),
        refNo: b.reference_no || '—',
        signedAmount: isCredit ? amt : -amt,
        rawBank: b,
      });
    });

    clubExpenses
      .filter((e) => e.payment_source === 'bank')
      .forEach((e) => {
        const amt = Number(e.amount || 0);
        combined.push({
          id: `exp-${e.id}`,
          date: (e.expense_date || '').substring(0, 10),
          sortKey: `${(e.expense_date || '').substring(0, 10)}_${e.created_at || ''}`,
          kind: 'bank_expense',
          entryType: 'bank_expense',
          label: 'Club Expense (Bank)',
          note: e.title + (e.notes ? ` — ${e.notes}` : ''),
          refNo: e.reference_no || '—',
          signedAmount: -amt,
          rawExpense: e,
        });
      });

    clubProjects.forEach((p) => {
      const totalCost = getProjectTotalCost(p);
      if (p.funding_source === 'bank' && totalCost > 0) {
        const pDate = (p.purchase_date || '').substring(0, 10);
        combined.push({
          id: `proj-out-${p.id}`,
          date: pDate,
          sortKey: `${pDate}_${p.created_at || ''}_out`,
          kind: 'project_entry',
          entryType: 'project_outflow',
          label: 'Project Investment (Bank)',
          note: `${p.name} (Purchase + Project Expenses)`,
          refNo: p.status.toUpperCase(),
          signedAmount: -totalCost,
        });
      }

      const saleAmt = Math.max(0, Number(p.sale_amount || 0));
      const returnDest = p.return_destination || p.funding_source;
      if (saleAmt > 0 && returnDest === 'bank') {
        const sDate = (p.sale_date || p.purchase_date || '').substring(0, 10);
        combined.push({
          id: `proj-in-${p.id}`,
          date: sDate,
          sortKey: `${sDate}_${p.updated_at || p.created_at || ''}_in`,
          kind: 'project_entry',
          entryType: 'project_return',
          label: 'Project Sale Return',
          note: `${p.name} (Sale Proceeds Credited)`,
          refNo: p.status.toUpperCase(),
          signedAmount: saleAmt,
        });
      }
    });

    // Sort oldest -> newest to compute exact running bank balance
    combined.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
    let running = 0;
    const withBalance: UnifiedBankRow[] = combined.map((row) => {
      running += row.signedAmount;
      return { ...row, runningBalance: running };
    });

    // Display newest -> oldest in table
    return withBalance.reverse();
  }, [bankDeposits, clubExpenses, clubProjects]);

  const filteredBankRows = useMemo(() => {
    if (bankFilter === 'all') return bankStatementRows;
    return bankStatementRows.filter((r) => r.entryType === bankFilter);
  }, [bankStatementRows, bankFilter]);

  // Yearly Collection Summary rows (mirrors Club Total Cash breakdown)
  const yearlyCollectionRows = useMemo(() => {
    const byYear = new Map<number, { principal: number; fine: number }>();
    monthlyDues.forEach((d) => {
      const paid = Number(d.amount_paid || 0);
      const fine = Number(d.fine_paid || 0);
      if (paid <= 0 && fine <= 0) return;
      const cur = byYear.get(d.year) || { principal: 0, fine: 0 };
      cur.principal += paid;
      cur.fine += fine;
      byYear.set(d.year, cur);
    });
    return Array.from(byYear.entries())
      .sort(([yA], [yB]) => yA - yB)
      .map(([year, vals]) => ({
        year,
        principal: vals.principal,
        fine: vals.fine,
      }));
  }, [monthlyDues]);

  const totalDeductions = totalBankCharges + totalClubExpenses;

  // Real treasury sparklines derived strictly from chronological statement & dues history
  const treasurySparklines = useMemo(() => {
    const chrono = [...bankStatementRows].reverse();
    const bankBalSeries = chrono.slice(-16).map((r) => Math.max(0, r.runningBalance));
    const collectionSeries = yearlyCollectionRows.map((y) => y.principal + y.fine);
    const expenseByMonth = new Map<string, number>();
    bankDeposits.forEach((b) => {
      if (b.entry_type === 'charge') {
        const k = String(b.deposited_at || '').slice(0, 7);
        if (k) expenseByMonth.set(k, (expenseByMonth.get(k) || 0) + Number(b.amount || 0));
      }
    });
    clubExpenses.forEach((e) => {
      const k = String(e.expense_date || '').slice(0, 7);
      if (k) expenseByMonth.set(k, (expenseByMonth.get(k) || 0) + Number(e.amount || 0));
    });
    const deductionSeries = Array.from(expenseByMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([, v]) => v);
    const cashSeries = Array<number>(12).fill(0);
    const nowYear = new Date().getFullYear();
    monthlyDues.forEach((d) => {
      if (d.year === nowYear && d.month >= 1 && d.month <= 12) {
        cashSeries[d.month - 1] += Number(d.amount_paid || 0) + Number(d.fine_paid || 0);
      }
    });
    return {
      collectionSeries,
      bankBalSeries,
      deductionSeries,
      cashSeries,
    };
  }, [bankStatementRows, yearlyCollectionRows, bankDeposits, clubExpenses, monthlyDues]);

  const openBankModal = (type: BankEntryType, entry: BankDeposit | null = null) => {
    setEditingBank(entry);
    setBankModalDefaultType(type);
    setBankModalOpen(true);
  };

  const openExpenseModal = (expense: ClubExpense | null = null) => {
    setEditingExpense(expense);
    setExpenseModalOpen(true);
  };

  const handleExportBankStatementPdf = () => {
    const todayIso = new Date().toISOString().substring(0, 10);
    const rows = [...bankStatementRows]
      .reverse()
      .map((r) => [
        r.date ? formatDate(r.date) : '-',
        r.label,
        r.note,
        r.refNo === '—' ? '-' : r.refNo,
        `${r.signedAmount >= 0 ? '+' : '-'}BDT ${Math.abs(Math.round(r.signedAmount)).toLocaleString('en-US')}`,
        `BDT ${Math.round(r.runningBalance).toLocaleString('en-US')}`,
      ]);

    downloadClubTablePdf({
      filename: `Bondhon_2017_Sonali_Bank_Statement_${todayIso}.pdf`,
      title: 'Sonali Bank PLC Account Statement (A/C 2102201027292)',
      subtitle: `Bhedarganj Branch, Shariatpur · Chronological bank ledger & running cash balance`,
      orientation: 'landscape',
      kpis: [
        { label: 'Current Bank Cash', value: `BDT ${Math.round(currentBankBalance).toLocaleString('en-US')}` },
        { label: 'Total Deposited', value: `BDT ${Math.round(totalBankDeposited).toLocaleString('en-US')}` },
        { label: 'Interest Credited', value: `BDT ${Math.round(totalBankInterest).toLocaleString('en-US')}` },
        { label: 'Bank Charges & VAT', value: `BDT ${Math.round(totalBankCharges).toLocaleString('en-US')}` },
      ],
      columns: [
        { header: 'Date', weight: 1.0, align: 'left', mono: true },
        { header: 'Transaction Type', weight: 1.3, align: 'left' },
        { header: 'Note / Particular', weight: 2.2, align: 'left' },
        { header: 'Slip / Ref No', weight: 1.0, align: 'left', mono: true },
        { header: 'Credit / Debit', weight: 1.3, align: 'right', mono: true },
        { header: 'Running Balance', weight: 1.4, align: 'right', mono: true },
      ],
      rows,
      totalsRow: [
        todayIso,
        'CLOSING BALANCE',
        'Sonali Bank PLC Current Cash',
        '-',
        '-',
        `BDT ${Math.round(currentBankBalance).toLocaleString('en-US')}`,
      ],
    });
  };

  const handleExportClubStatementPdf = () => {
    const todayIso = new Date().toISOString().substring(0, 10);
    const rows: (string | number)[][] = [];

    yearlyCollectionRows.forEach((yr) => {
      if (yr.principal > 0) {
        rows.push([
          String(yr.year),
          'Collection',
          `${yr.year} Principal Collection`,
          'Member Dues',
          '-',
          `+BDT ${Math.round(yr.principal).toLocaleString('en-US')}`,
        ]);
      }
      if (yr.fine > 0) {
        rows.push([
          String(yr.year),
          'Late Fine',
          `${yr.year} Jorimana Collection`,
          'Member Fines',
          '-',
          `+BDT ${Math.round(yr.fine).toLocaleString('en-US')}`,
        ]);
      }
    });

    if (totalAdmissionFees > 0) {
      rows.push([
        todayIso,
        'Admission Fee',
        'Member Admission & Share-Increase Fees',
        'Club Profit Pool',
        '-',
        `+BDT ${Math.round(totalAdmissionFees).toLocaleString('en-US')}`,
      ]);
    }

    bankDeposits
      .filter((b) => b.entry_type === 'interest' || b.entry_type === 'charge')
      .forEach((b) => {
        const isInt = b.entry_type === 'interest';
        const amt = Math.round(Number(b.amount || 0)).toLocaleString('en-US');
        rows.push([
          b.deposited_at ? formatDate(b.deposited_at) : '-',
          isInt ? 'Bank Interest' : 'Bank Charge',
          b.notes || (isInt ? 'Credit from Interest' : 'Bank Charge'),
          'Sonali Bank PLC',
          b.reference_no || '-',
          `${isInt ? '+' : '-'}BDT ${amt}`,
        ]);
      });

    clubExpenses.forEach((e) => {
      const amt = Math.round(Number(e.amount || 0)).toLocaleString('en-US');
      rows.push([
        e.expense_date ? formatDate(e.expense_date) : '-',
        EXPENSE_CATEGORY_LABELS[e.category] || e.category,
        e.title,
        e.payment_source === 'bank' ? 'Sonali Bank A/C' : 'Cash in Hand',
        e.reference_no || '-',
        `-BDT ${amt}`,
      ]);
    });

    if (totalProjectInvested > 0) {
      rows.push([
        todayIso,
        'Project Outflow',
        `Total Project Purchases & Expenses (${clubProjects.length} projects)`,
        'Club Investments',
        '-',
        `-BDT ${Math.round(totalProjectInvested).toLocaleString('en-US')}`,
      ]);
    }
    if (totalProjectRevenue > 0) {
      rows.push([
        todayIso,
        'Project Return',
        'Total Project Sales & Realized Returns',
        'Club Investments',
        '-',
        `+BDT ${Math.round(totalProjectRevenue).toLocaleString('en-US')}`,
      ]);
    }

    downloadClubTablePdf({
      filename: `Bondhon_2017_Club_Treasury_Cashbook_${todayIso}.pdf`,
      title: 'Club Total Cash & Expense Reconciliation Statement',
      subtitle: 'Complete treasury cashbook combining member inflows, bank interest, charges & expenses',
      orientation: 'landscape',
      kpis: [
        { label: 'Total Collected', value: `BDT ${Math.round(totalClubCollected).toLocaleString('en-US')}` },
        ...(totalAdmissionFees > 0
          ? [{ label: 'Entry Fees', value: `BDT ${Math.round(totalAdmissionFees).toLocaleString('en-US')}` }]
          : []),
        { label: 'Bank Interest', value: `BDT ${Math.round(totalBankInterest).toLocaleString('en-US')}` },
        { label: 'Total Deductions', value: `BDT ${Math.round(totalDeductions).toLocaleString('en-US')}` },
        { label: 'Net Available Balance', value: `BDT ${Math.round(netClubAvailableBalance).toLocaleString('en-US')}` },
      ],
      columns: [
        { header: 'Date / FY', weight: 1.0, align: 'left', mono: true },
        { header: 'Category', weight: 1.2, align: 'left' },
        { header: 'Particular / Description', weight: 2.2, align: 'left' },
        { header: 'Source / Account', weight: 1.3, align: 'left' },
        { header: 'Ref No', weight: 1.0, align: 'left', mono: true },
        { header: 'Amount (BDT)', weight: 1.3, align: 'right', mono: true },
      ],
      rows,
      totalsRow: [
        'SUMMARY',
        'NET AVAILABLE',
        'Club Net Available Balance',
        'Bank + Cash',
        '-',
        `BDT ${Math.round(netClubAvailableBalance).toLocaleString('en-US')}`,
      ],
    });
  };

  return (
    <PageTransition className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#2A2F3A]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#EDEFF3] flex items-center gap-2.5">
            <Landmark className="w-6 h-6 text-[#5B8DEF]" />
            <span>Sonali Bank &amp; Club Expense Ledger</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#9AA4B2] mt-0.5">
            Track Bank Deposits, Interest, Service Charges (SMS/VAT/TDS), and Club Expenses to maintain exact Net Available Balance
          </p>
        </div>

        {canEditAdmin && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => openBankModal('deposit')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#5B8DEF] hover:bg-[#4A7DE0] rounded-xl shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>+ Bank Transaction</span>
            </button>

            <button
              type="button"
              onClick={() => openExpenseModal()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#D6AC62] bg-[#D6AC62]/15 hover:bg-[#D6AC62]/25 border border-[#D6AC62]/35 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>+ Club Expense</span>
            </button>
          </div>
        )}
      </div>

      {/* Hero Chart: Live Fund Flow Waterfall */}
      <FundFlowWaterfallChart
        principalCollected={totalClubPrincipalCollected}
        fineCollected={totalClubFineCollected}
        admissionFees={totalAdmissionFees}
        bankInterest={totalBankInterest}
        projectNetPL={realizedProjectNetPL}
        clubExpenses={totalClubExpenses}
        bankCharges={totalBankCharges}
        activeProjectsCapital={activeProjectsCapital}
        availableFund={netClubAvailableBalance}
        pulseStamp={Math.max(pulsedKeys.bank, pulsedKeys.expenses, pulsedKeys.projects, pulsedKeys.collected)}
      />

      {/* 5 Primary Treasury & Collection Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <KpiSparkCard
          label="Total Member Collection"
          value={totalClubCollected}
          sublabel={`Dues: ${formatBDT(totalClubPrincipalCollected)} · Fine: ${formatBDT(totalClubFineCollected)}`}
          changeLabel={`${yearlyCollectionRows.length} FY`}
          sparkData={treasurySparklines.collectionSeries}
          sparkColor="#5B8DEF"
          delay={0.02}
          pulseStamp={pulsedKeys.collected}
        />
        <KpiSparkCard
          label="Club Net Available"
          value={netClubAvailableBalance}
          sublabel={`Int: +${formatBDT(totalBankInterest)} · Proj: ${formatBDT(activeProjectsCapital)}`}
          changeLabel={
            realizedProjectNetPL !== 0
              ? `P&L ${realizedProjectNetPL >= 0 ? '+' : '-'}${formatBDT(Math.abs(realizedProjectNetPL))}`
              : 'Reconciled'
          }
          sparkData={treasurySparklines.bankBalSeries}
          sparkColor="#3DD6C6"
          delay={0.05}
          pulseStamp={Math.max(pulsedKeys.bank, pulsedKeys.expenses, pulsedKeys.projects, pulsedKeys.collected)}
        />
        <KpiSparkCard
          label="Bank Account Cash"
          value={currentBankBalance}
          sublabel="Sonali Bank A/C 2102201027292"
          changeLabel={`${formatBDT(totalBankDeposited)} dep`}
          sparkData={treasurySparklines.bankBalSeries}
          sparkColor="#9B8CFF"
          delay={0.08}
          pulseStamp={pulsedKeys.bank}
        />
        <KpiSparkCard
          label="Cash in Hand"
          value={cashInHandBalance}
          sublabel={`${bankDepositProgress}% depositable banked`}
          changeLabel={`${bankDepositProgress}%`}
          sparkData={treasurySparklines.cashSeries}
          sparkColor="#D6AC62"
          delay={0.11}
          pulseStamp={Math.max(pulsedKeys.bank, pulsedKeys.collected)}
        />
        <KpiSparkCard
          label="Fees & Expenses"
          value={totalDeductions}
          sublabel={`Fees: ${formatBDT(totalBankCharges)} · Exp: ${formatBDT(totalClubExpenses)}`}
          changeLabel={`Yield ${totalBankInterest + realizedProjectNetPL >= 0 ? '+' : '-'}${formatBDT(Math.abs(totalBankInterest + realizedProjectNetPL))}`}
          sparkData={treasurySparklines.deductionSeries}
          sparkColor="#F06A6A"
          positiveIsGood={false}
          delay={0.14}
          pulseStamp={Math.max(pulsedKeys.expenses, pulsedKeys.bank)}
        />
      </div>

      {/* Reconciliation Formula Accounting Bar */}
      <SpotCard
        delay={0.12}
        pulseStamp={Math.max(pulsedKeys.bank, pulsedKeys.expenses, pulsedKeys.projects, pulsedKeys.collected)}
        className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs"
      >
        <span className="font-bold text-[#EDEFF3] uppercase tracking-wider text-xs shrink-0">
          Reconciliation Formula
        </span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono tabular-nums">
          <span className="text-[#EDEFF3]">
            Collections <strong className="text-[#3DD6C6]">{formatBDT(totalClubCollected)}</strong>
          </span>
          {totalAdmissionFees > 0 && (
            <>
              <span className="text-[#9AA4B2]">+</span>
              <span className="text-[#EDEFF3]">
                Entry Fees <strong className="text-amber-500 text-[#D6AC62]">{formatBDT(totalAdmissionFees)}</strong>
              </span>
            </>
          )}
          <span className="text-[#9AA4B2]">+</span>
          <span className="text-[#EDEFF3]">
            Interest <strong className="text-[#D6AC62]">{formatBDT(totalBankInterest)}</strong>
          </span>
          <span className="text-[#9AA4B2]">−</span>
          <span className="text-[#EDEFF3]">
            Fees &amp; Expenses <strong className="text-rose-500 text-[#F06A6A]">{formatBDT(totalBankCharges + totalClubExpenses)}</strong>
          </span>
          {(totalProjectInvested > 0 || totalProjectRevenue > 0) && (
            <>
              <span className="text-[#9AA4B2]">−</span>
              <span className="text-[#EDEFF3]">
                Projects Cost <strong className="text-[#E5A84B]">{formatBDT(totalProjectInvested)}</strong>
              </span>
              <span className="text-[#9AA4B2]">+</span>
              <span className="text-[#EDEFF3]">
                Returns <strong className="text-emerald-500 text-[#3FB984]">{formatBDT(totalProjectRevenue)}</strong>
              </span>
            </>
          )}
          <span className="text-[#9AA4B2]">=</span>
          <span className="font-extrabold text-[#3DD6C6] border-l border-[#2A2F3A] pl-3">
            Available {formatBDT(netClubAvailableBalance)}
          </span>
        </div>
      </SpotCard>

      {/* Interactive Charts: Expense Category Donut & Cashflow Area Chart */}
      <TreasuryAnalyticsCharts
        currentBankBalance={currentBankBalance}
        cashInHandBalance={cashInHandBalance}
        totalBankDeposited={totalBankDeposited}
        totalBankInterest={totalBankInterest}
        totalBankCharges={totalBankCharges}
        totalClubExpenses={totalClubExpenses}
        bankDeposits={bankDeposits}
        clubExpenses={clubExpenses}
        pulseStamp={Math.max(pulsedKeys.bank, pulsedKeys.expenses)}
      />

      {/* View Switcher & Export */}
      <div className="surface-card p-3.5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#1F232C] border border-[#2A2F3A] rounded-xl self-start w-full sm:w-auto max-w-full overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('bank')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'bank'
                ? 'bg-[#5B8DEF] text-white shadow-2xs'
                : 'text-[#9AA4B2] hover:text-[#EDEFF3] hover:text-[#EDEFF3]'
            }`}
          >
            Sonali Bank Account Statement ({bankStatementRows.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('club')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'club'
                ? 'bg-[#5B8DEF] text-white shadow-2xs'
                : 'text-[#9AA4B2] hover:text-[#EDEFF3] hover:text-[#EDEFF3]'
            }`}
          >
            Club Cashbook &amp; Expenses ({clubExpenses.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'bank' && (
            <select
              value={bankFilter}
              onChange={(e) => setBankFilter(e.target.value as typeof bankFilter)}
              className="min-h-[44px] px-3 py-2 text-xs font-semibold bg-[#1F232C] border border-[#2A2F3A] rounded-xl text-[#EDEFF3] focus:outline-hidden cursor-pointer flex-1 sm:flex-initial"
            >
              <option value="all" className="bg-[#171A21] text-[#EDEFF3]">All Bank Entries</option>
              <option value="deposit" className="bg-[#171A21] text-[#EDEFF3]">Deposits Only (+)</option>
              <option value="interest" className="bg-[#171A21] text-[#EDEFF3]">Bank Interest Only (+)</option>
              <option value="project_return" className="bg-[#171A21] text-[#EDEFF3]">Project Returns (+)</option>
              <option value="charge" className="bg-[#171A21] text-[#EDEFF3]">Bank Charges / VAT / TDS (-)</option>
              <option value="withdrawal" className="bg-[#171A21] text-[#EDEFF3]">Withdrawals (-)</option>
              <option value="bank_expense" className="bg-[#171A21] text-[#EDEFF3]">Expenses Paid via Bank (-)</option>
              <option value="project_outflow" className="bg-[#171A21] text-[#EDEFF3]">Project Investments (-)</option>
            </select>
          )}

          <button
            type="button"
            onClick={activeTab === 'bank' ? handleExportBankStatementPdf : handleExportClubStatementPdf}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 text-xs font-bold text-[#EDEFF3] bg-[#1F232C] border border-[#2A2F3A] hover:border-[#5B8DEF] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#5B8DEF]" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {(currentBankBalance < 0 || cashInHandBalance < 0 || netClubAvailableBalance < 0) && (
        <div
          role="alert"
          className="rounded-xl bg-rose-500/12 border border-rose-500/35 px-4 py-3 flex items-start gap-2.5 text-xs text-[#F06A6A]"
        >
          <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          <div>
            <strong className="font-bold block">Reconciliation Alert: Negative Balance Detected</strong>
            <span>
              Bank: {formatBDT(currentBankBalance)} · Cash in Hand: {formatBDT(cashInHandBalance)} ·
              Net Available: {formatBDT(netClubAvailableBalance)}. Please verify transfers, funding
              sources, or duplicate withdrawals.
            </span>
          </div>
        </div>
      )}

      {/* TAB 1: SONALI BANK STATEMENT */}
      {activeTab === 'bank' && (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#2A2F3A] flex flex-wrap items-center justify-between gap-3 bg-[#121419]/40">
            <div>
              <h2 className="text-sm font-bold text-[#EDEFF3]">
                Bank Account Statement — Sonali Bank PLC (A/C 2102201027292)
              </h2>
              <p className="text-xs text-[#9AA4B2]">
                Chronological ledger with running bank cash balance
              </p>
            </div>
            <div className="text-right">
              <span className="text-xs uppercase tracking-wider text-[#9AA4B2] block">
                Current Account Cash
              </span>
              <span className="text-base font-extrabold font-mono text-[#3DD6C6] tabular-nums">
                {formatBDT(currentBankBalance)}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#1F232C] text-[#9AA4B2] border-b border-[#2A2F3A]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold">Note / Particular</th>
                  <th className="py-3 px-4 font-semibold">Slip / Ref</th>
                  <th className="py-3 px-4 font-semibold text-right">Amount (৳)</th>
                  <th className="py-3 px-4 font-semibold text-right">Running Balance</th>
                  {canEditAdmin && <th className="py-3 px-4 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2A2F3A]">
                {filteredBankRows.length === 0 ? (
                  <tr>
                    <td colSpan={canEditAdmin ? 7 : 6} className="py-10 text-center text-[#9AA4B2]">
                      {canEditAdmin
                        ? 'No Sonali Bank entries match this filter yet. Click "+ Bank Transaction" to add a deposit, charge, interest, or withdrawal.'
                        : 'No Sonali Bank entries match this filter.'}
                    </td>
                  </tr>
                ) : (
                  filteredBankRows.map((row) => {
                    const isDeleting = confirmDeleteId === row.id;
                    const badgeClass =
                      row.entryType === 'bank_expense' || row.entryType === 'project_outflow'
                        ? 'bg-rose-500/12 text-[#F06A6A] border-rose-500/30'
                        : row.entryType === 'project_return'
                        ? 'bg-emerald-500/12 text-[#3FB984] border-emerald-500/30'
                        : BANK_TYPE_LABELS[row.entryType].badge;

                    return (
                      <tr key={row.id} className="hover:bg-[#1F232C]/60 transition-colors">
                        <td className="py-3 px-4 font-mono text-[#EDEFF3] whitespace-nowrap tabular-nums">
                          {formatDate(row.date)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-bold ${badgeClass}`}>
                            {row.entryType === 'interest' ? (
                              <Percent className="w-3 h-3" />
                            ) : row.signedAmount >= 0 ? (
                              <ArrowDownLeft className="w-3 h-3" />
                            ) : (
                              <ArrowUpRight className="w-3 h-3" />
                            )}
                            <span>{row.label}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 font-medium text-[#EDEFF3] max-w-xs truncate">
                          {row.note}
                        </td>
                        <td className="py-3 px-4 font-mono text-[#9AA4B2] whitespace-nowrap">
                          <span>{row.refNo}</span>
                          {row.rawBank?.proof_image_url && (
                            <button
                              type="button"
                              onClick={() =>
                                setProofPreview({
                                  url: row.rawBank!.proof_image_url!,
                                  title: `Sonali Bank ${row.label} Slip`,
                                  subtitle: `${formatDate(row.date)} · ${formatBDT(Math.abs(row.signedAmount))}${
                                    row.refNo && row.refNo !== '—' ? ` · Ref: ${row.refNo}` : ''
                                  }`,
                                })
                              }
                              className="mt-1 inline-flex items-center gap-1 text-xs font-sans font-semibold text-[#5B8DEF] hover:underline cursor-pointer whitespace-nowrap"
                              title="View Bank Deposit Slip Image"
                            >
                              <ImageIcon className="w-3 h-3" />
                              <span>Slip Proof</span>
                            </button>
                          )}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                            row.signedAmount >= 0
                              ? 'text-[#3DD6C6]'
                              : 'text-[#F06A6A]'
                          }`}
                        >
                          {row.signedAmount >= 0 ? `+${formatBDT(row.signedAmount)}` : `-${formatBDT(Math.abs(row.signedAmount))}`}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-[#EDEFF3] tabular-nums whitespace-nowrap">
                          {formatBDT(row.runningBalance)}
                        </td>
                        {canEditAdmin && (
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {row.kind === 'project_entry' ? (
                              <Link
                                to="/admin/projects"
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#5B8DEF] hover:bg-[#1F232C] rounded-lg"
                                title="Manage in Projects Portal"
                              >
                                <Briefcase className="w-3 h-3" />
                                <span>Project</span>
                              </Link>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    row.kind === 'bank_entry' && row.rawBank
                                      ? openBankModal((row.rawBank.entry_type || 'deposit') as BankEntryType, row.rawBank)
                                      : row.rawExpense && openExpenseModal(row.rawExpense)
                                  }
                                  className="p-1.5 text-[#9AA4B2] hover:text-[#5B8DEF] rounded-lg hover:bg-[#1F232C] cursor-pointer"
                                  title="Edit Entry"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                {isDeleting ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (row.kind === 'bank_entry' && row.rawBank) {
                                          deleteBankDeposit(row.rawBank.id);
                                        } else if (row.rawExpense) {
                                          deleteClubExpense(row.rawExpense.id);
                                        }
                                        setConfirmDeleteId(null);
                                      }}
                                      className="px-2 py-0.5 bg-rose-600 text-white rounded text-xs font-bold cursor-pointer"
                                    >
                                      Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="px-1.5 py-0.5 text-[#9AA4B2] text-xs cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(row.id)}
                                    className="p-1.5 text-[#9AA4B2] hover:text-[#F06A6A] rounded-lg hover:bg-[#F06A6A]/10 cursor-pointer"
                                    title="Delete Entry"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: CLUB CASHBOOK RECONCILIATION & EXPENSES */}
      {activeTab === 'club' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Club Total Cash Reconciliation Sheet (like user's right-hand Excel table) */}
          <div className="lg:col-span-5 surface-card rounded-2xl overflow-hidden self-start">
            <div className="px-5 py-4 border-b border-[#2A2F3A] flex items-center justify-between bg-[#121419]/40">
              <div>
                <h2 className="text-sm font-bold text-[#EDEFF3] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#5B8DEF]" />
                  <span>Club Total Cash Statement</span>
                </h2>
                <p className="text-xs text-[#9AA4B2]">
                  Net Available Balance Calculation
                </p>
              </div>
              <span className="text-base font-extrabold font-mono text-[#3DD6C6] tabular-nums">
                {formatBDT(netClubAvailableBalance)}
              </span>
            </div>

            <div className="divide-y divide-[#2A2F3A] text-xs">
              {yearlyCollectionRows.map((yr) => (
                <React.Fragment key={yr.year}>
                  {yr.principal > 0 && (
                    <div className="px-5 py-2.5 flex items-center justify-between">
                      <span className="font-medium text-[#EDEFF3]">
                        {yr.year} Principal Collection
                      </span>
                      <span className="font-mono font-bold text-[#3DD6C6] tabular-nums">
                        +{formatBDT(yr.principal)}
                      </span>
                    </div>
                  )}
                  {yr.fine > 0 && (
                    <div className="px-5 py-2.5 flex items-center justify-between">
                      <span className="font-medium text-[#EDEFF3]">
                        {yr.year} Jorimana Collection
                      </span>
                      <span className="font-mono font-bold text-[#D6AC62] tabular-nums">
                        +{formatBDT(yr.fine)}
                      </span>
                    </div>
                  )}
                </React.Fragment>
              ))}

              {totalAdmissionFees > 0 && (
                <div className="px-5 py-2.5 flex items-center justify-between bg-amber-500/8">
                  <span className="font-semibold text-[#D6AC62]">
                    Admission &amp; Share-Increase Fees
                  </span>
                  <span className="font-mono font-bold text-[#D6AC62] tabular-nums">
                    +{formatBDT(totalAdmissionFees)}
                  </span>
                </div>
              )}

              {totalBankInterest > 0 && (
                <div className="px-5 py-2.5 flex items-center justify-between bg-[#D6AC62]/8">
                  <span className="font-semibold text-[#D6AC62]">
                    Bank Interest Credited
                  </span>
                  <span className="font-mono font-bold text-[#D6AC62] tabular-nums">
                    +{formatBDT(totalBankInterest)}
                  </span>
                </div>
              )}

              {totalBankCharges > 0 && (
                <div className="px-5 py-2.5 flex items-center justify-between bg-rose-500/8">
                  <span className="font-semibold text-[#F06A6A]">
                    Bank Charges, VAT &amp; TDS
                  </span>
                  <span className="font-mono font-bold text-[#F06A6A] tabular-nums">
                    -{formatBDT(totalBankCharges)}
                  </span>
                </div>
              )}

              {totalClubExpenses > 0 && (
                <div className="px-5 py-2.5 flex items-center justify-between bg-rose-500/8">
                  <span className="font-semibold text-[#F06A6A]">
                    Club Expenses ({clubExpenses.length} items)
                  </span>
                  <span className="font-mono font-bold text-[#F06A6A] tabular-nums">
                    -{formatBDT(totalClubExpenses)}
                  </span>
                </div>
              )}

              {activeProjectsCapital > 0 && (
                <div className="px-5 py-2.5 flex items-center justify-between bg-[#D6AC62]/8">
                  <span className="font-semibold text-[#D6AC62]">
                    Active Projects Deployed Capital
                  </span>
                  <span className="font-mono font-bold text-[#D6AC62] tabular-nums">
                    -{formatBDT(activeProjectsCapital)}
                  </span>
                </div>
              )}

              {realizedProjectNetPL !== 0 && (
                <div
                  className={`px-5 py-2.5 flex items-center justify-between ${
                    realizedProjectNetPL >= 0 ? 'bg-emerald-500/8' : 'bg-rose-500/8'
                  }`}
                >
                  <span
                    className={`font-semibold ${
                      realizedProjectNetPL >= 0
                        ? 'text-[#3FB984]'
                        : 'text-[#F06A6A]'
                    }`}
                  >
                    Realized Project {realizedProjectNetPL >= 0 ? 'Profit' : 'Loss'}
                  </span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      realizedProjectNetPL >= 0
                        ? 'text-[#3FB984]'
                        : 'text-[#F06A6A]'
                    }`}
                  >
                    {realizedProjectNetPL >= 0
                      ? `+${formatBDT(realizedProjectNetPL)}`
                      : `-${formatBDT(Math.abs(realizedProjectNetPL))}`}
                  </span>
                </div>
              )}

              <div className="px-5 py-3.5 flex items-center justify-between bg-[#1F232C] text-white font-bold">
                <span>Club Net Available Balance</span>
                <span className="font-mono text-sm text-[#3DD6C6] tabular-nums">
                  {formatBDT(netClubAvailableBalance)}
                </span>
              </div>
            </div>
          </div>

          {/* Right: Club Expenses Ledger Table */}
          <div className="lg:col-span-7 surface-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#2A2F3A] flex items-center justify-between bg-[#121419]/40">
              <div>
                <h2 className="text-sm font-bold text-[#EDEFF3]">
                  Club Expenses &amp; Non-Bank Deductions
                </h2>
                <p className="text-xs text-[#9AA4B2]">
                  Account opening fees, operations, events &amp; welfare costs
                </p>
              </div>
              {canEditAdmin && (
                <button
                  type="button"
                  onClick={() => openExpenseModal()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Add Expense</span>
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#1F232C] text-[#9AA4B2] border-b border-[#2A2F3A]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Date</th>
                    <th className="py-3 px-4 font-semibold">Particular</th>
                    <th className="py-3 px-4 font-semibold">Source</th>
                    <th className="py-3 px-4 font-semibold text-right">Amount</th>
                    {canEditAdmin && <th className="py-3 px-4 font-semibold text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A2F3A]">
                  {clubExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={canEditAdmin ? 5 : 4} className="py-10 text-center text-[#9AA4B2] space-y-2">
                        <CheckCircle2 className="w-7 h-7 text-[#5B8DEF] mx-auto" />
                        <p>No club expenses recorded yet.</p>
                      </td>
                    </tr>
                  ) : (
                    clubExpenses.map((exp) => {
                      const delKey = `clubexp-${exp.id}`;
                      const isDeleting = confirmDeleteId === delKey;
                      return (
                        <tr key={exp.id} className="hover:bg-[#1F232C]/60 transition-colors">
                          <td className="py-3 px-4 font-mono text-[#EDEFF3] whitespace-nowrap tabular-nums">
                            {formatDate(exp.expense_date)}
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-semibold text-[#EDEFF3] block">
                              {exp.title}
                            </span>
                            <span className="text-xs text-[#9AA4B2]">
                              {EXPENSE_CATEGORY_LABELS[exp.category] || exp.category}
                              {exp.reference_no ? ` · Ref: ${exp.reference_no}` : ''}
                            </span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md border text-xs font-bold ${
                                exp.payment_source === 'bank'
                                  ? 'bg-[#5B8DEF]/12 text-[#5B8DEF] border-[#5B8DEF]/30 border-[#5B8DEF]/35'
                                  : 'bg-[#D6AC62]/15 text-[#D6AC62] border-[#D6AC62]/35'
                              }`}
                            >
                              {exp.payment_source === 'bank' ? 'Sonali Bank A/C' : 'Cash in Hand'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-[#F06A6A] tabular-nums whitespace-nowrap">
                            -{formatBDT(exp.amount)}
                          </td>
                          {canEditAdmin && (
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openExpenseModal(exp)}
                                  className="p-1.5 text-[#9AA4B2] hover:text-[#5B8DEF] rounded-lg hover:bg-[#1F232C] cursor-pointer"
                                  title="Edit Expense"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                {isDeleting ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        deleteClubExpense(exp.id);
                                        setConfirmDeleteId(null);
                                      }}
                                      className="px-2 py-0.5 bg-rose-600 text-white rounded text-xs font-bold cursor-pointer"
                                    >
                                      Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="px-1.5 py-0.5 text-[#9AA4B2] text-xs cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(delKey)}
                                    className="p-1.5 text-[#9AA4B2] hover:text-[#F06A6A] rounded-lg hover:bg-[#F06A6A]/10 cursor-pointer"
                                    title="Delete Expense"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Admin-only Write Modals */}
      {canEditAdmin && (
        <>
          <BankEntryModal
            isOpen={bankModalOpen}
            onClose={() => setBankModalOpen(false)}
            editingEntry={editingBank}
            defaultEntryType={bankModalDefaultType}
          />

          <ClubExpenseModal
            isOpen={expenseModalOpen}
            onClose={() => setExpenseModalOpen(false)}
            editingExpense={editingExpense}
          />
        </>
      )}

      <ProofImageModal target={proofPreview} onClose={() => setProofPreview(null)} />
    </PageTransition>
  );
};
