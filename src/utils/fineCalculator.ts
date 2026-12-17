import {
  BankDeposit,
  ClubExpense,
  ClubProject,
  DatedPoolEvent,
  DueStatus,
  Member,
  MemberFinancialSummary,
  MonthlyDue,
  ShareCohortMember,
} from '../types';

export const FINE_PER_SHARE = 50;
export const MONTHLY_DEADLINE_DAY = 12;

export type MonthlyDueWithMeta = MonthlyDue & {
  isVirtual?: boolean;
};

/**
 * Parses a Date or YYYY-MM-DD string into local year/month/day without UTC timezone drift.
 */
export function parseLocalDate(dateInput: Date | string = new Date()): Date {
  if (dateInput instanceof Date) {
    return dateInput;
  }
  const datePart = String(dateInput).substring(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const parsed = new Date(dateInput);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
}

/**
 * Club Collection Rule:
 * Installments for a billing month (e.g. January) are paid during the following month
 * (e.g. February), and the deadline without fine is the 12th of that following month (Feb 12).
 */
export function getDueDeadline(
  billingMonth: number,
  billingYear: number
): { deadlineMonth: number; deadlineYear: number; deadlineDay: number } {
  const deadlineMonth = billingMonth === 12 ? 1 : billingMonth + 1;
  const deadlineYear = billingMonth === 12 ? billingYear + 1 : billingYear;
  return {
    deadlineMonth,
    deadlineYear,
    deadlineDay: MONTHLY_DEADLINE_DAY,
  };
}

/**
 * Given a payment date (e.g. in February 2026), returns the billing period it settles (January 2026).
 */
export function getBillingPeriodFromPaymentDate(
  paymentDate: Date | string = new Date()
): { billingMonth: number; billingYear: number } {
  const d = parseLocalDate(paymentDate);
  const payMonth = d.getMonth() + 1;
  const payYear = d.getFullYear();
  if (payMonth === 1) {
    return { billingMonth: 12, billingYear: payYear - 1 };
  }
  return { billingMonth: payMonth - 1, billingYear: payYear };
}

/**
 * Returns true if the 12th of the FOLLOWING month (e.g. Feb 12 for January's due)
 * has passed relative to referenceDate.
 */
export function isAfterMonthDeadline(
  billingMonth: number,
  billingYear: number,
  referenceDate: Date | string = new Date()
): boolean {
  const ref = parseLocalDate(referenceDate);
  const curYear = ref.getFullYear();
  const curMonth = ref.getMonth() + 1;
  const curDay = ref.getDate();

  const { deadlineMonth, deadlineYear } = getDueDeadline(billingMonth, billingYear);

  if (deadlineYear < curYear) return true;
  if (deadlineYear === curYear && deadlineMonth < curMonth) return true;
  if (deadlineYear === curYear && deadlineMonth === curMonth && curDay > MONTHLY_DEADLINE_DAY) {
    return true;
  }
  return false;
}

export interface DueBreakdown {
  sharesCount: number;
  principalDue: number;
  principalPaid: number;
  principalOutstanding: number;
  fineDue: number;
  finePaid: number;
  fineOutstanding: number;
  totalDue: number;
  totalPaid: number;
  totalOutstanding: number;
  isLate: boolean;
  isFullySettled: boolean;
}

/**
 * Calculates principal + late fine breakdown for a monthly due record.
 * Rule: ৳50 fine per share/name if unpaid after the 12th of the following month (e.g. Jan due -> Feb 12).
 * Example: 1 name = 500 + 50 = 550৳; 2 names = 1000 + 100 = 1100৳; 3 names = 1500 + 150 = 1650৳.
 */
export function calculateDueBreakdown(
  due: MonthlyDue,
  sharesCountInput?: number,
  referenceDate: Date = new Date()
): DueBreakdown {
  const sharesCount = Math.max(
    1,
    sharesCountInput || due.member?.shares_count || Math.round(Number(due.amount_due || 500) / 500) || 1
  );

  const principalDue = Number(due.amount_due || 0);
  const principalPaid = Number(due.amount_paid || 0);
  const principalOutstanding = Math.max(0, principalDue - principalPaid);

  const isLate = isAfterMonthDeadline(due.month, due.year, referenceDate);
  const standardFine = sharesCount * FINE_PER_SHARE;
  const recordedFineDue = Number(due.fine_due || 0);
  const finePaid = Number(due.fine_paid || 0);

  let effectiveFineDue = 0;
  if (due.fine_waived) {
    effectiveFineDue = finePaid;
  } else if (recordedFineDue > 0) {
    effectiveFineDue = Math.max(recordedFineDue, finePaid);
  } else if (due.status !== 'paid' && isLate) {
    effectiveFineDue = standardFine;
  } else if (finePaid > 0) {
    effectiveFineDue = finePaid;
  }

  const fineOutstanding = Math.max(0, effectiveFineDue - finePaid);
  const totalDue = principalDue + effectiveFineDue;
  const totalPaid = principalPaid + finePaid;
  const totalOutstanding = principalOutstanding + fineOutstanding;

  return {
    sharesCount,
    principalDue,
    principalPaid,
    principalOutstanding,
    fineDue: effectiveFineDue,
    finePaid,
    fineOutstanding,
    totalDue,
    totalPaid,
    totalOutstanding,
    isLate: effectiveFineDue > 0,
    isFullySettled: totalOutstanding === 0,
  };
}

/**
 * Builds a complete month-by-month ledger for a member from their join date (default 2024-04)
 * through the current active collection period (previous calendar month of referenceDate).
 * Missing months for active members are dynamically represented as unpaid rows with auto-fines.
 */
export function buildMemberCompleteLedger(
  member: Member,
  existingDues: MonthlyDue[],
  referenceDate: Date = new Date()
): MonthlyDueWithMeta[] {
  const existingMap = new Map<string, MonthlyDue>();
  let minExistingKey = Infinity;

  existingDues.forEach((d) => {
    const key = d.year * 100 + d.month;
    if (key < minExistingKey) minExistingKey = key;
    existingMap.set(`${d.year}-${d.month}`, { ...d, member });
  });

  const joinParsed = parseLocalDate(member.join_date || '2024-04-01');
  const joinYear = joinParsed.getFullYear();
  const joinMonth = joinParsed.getMonth() + 1;
  const joinKey = joinYear * 100 + joinMonth;

  const startKey = Math.min(joinKey, minExistingKey);
  let startYear = Math.floor(startKey / 100);
  let startMonth = startKey % 100;

  const { billingMonth: activeEndMonth, billingYear: activeEndYear } =
    getBillingPeriodFromPaymentDate(referenceDate);
  const activeEndKey = activeEndYear * 100 + activeEndMonth;

  const result: MonthlyDueWithMeta[] = [];
  const includedKeys = new Set<string>();

  if (member.status === 'active' && startKey <= activeEndKey) {
    let y = startYear;
    let m = startMonth;
    const defaultMonthly = member.monthly_contribution || (member.shares_count || 1) * 500;

    while (y * 100 + m <= activeEndKey) {
      const keyStr = `${y}-${m}`;
      includedKeys.add(keyStr);
      const real = existingMap.get(keyStr);
      if (real) {
        result.push({ ...real, isVirtual: false });
      } else {
        result.push({
          id: `virtual-${member.id}-${y}-${m}`,
          member_id: member.id,
          member,
          month: m,
          year: y,
          amount_due: defaultMonthly,
          amount_paid: 0,
          fine_due: 0,
          fine_paid: 0,
          status: 'unpaid',
          paid_at: null,
          isVirtual: true,
        });
      }

      if (m === 12) {
        m = 1;
        y += 1;
      } else {
        m += 1;
      }
    }
  }

  // Append any existing records outside the active window (e.g. advance payments or inactive member records)
  existingDues.forEach((d) => {
    const keyStr = `${d.year}-${d.month}`;
    if (!includedKeys.has(keyStr)) {
      result.push({ ...d, member, isVirtual: false });
    }
  });

  return result.sort((a, b) => b.year * 100 + b.month - (a.year * 100 + a.month));
}

/**
 * Computes real-time financial summary across all expected & recorded billing months.
 */
export function computeMemberFinancialSummary(
  member: Member,
  existingDues: MonthlyDue[],
  referenceDate: Date = new Date()
): MemberFinancialSummary {
  const ledger = buildMemberCompleteLedger(member, existingDues, referenceDate);
  const shares = member.shares_count || 1;

  let totalPrincipalBilled = 0;
  let totalPaid = 0;
  let principalOutstanding = 0;
  let totalFineCharged = 0;
  let totalFinePaid = 0;
  let totalFinePending = 0;
  let totalPaidMonths = 0;
  let unpaidMonthsCount = 0;

  ledger.forEach((d) => {
    const bd = calculateDueBreakdown(d, shares, referenceDate);
    totalPrincipalBilled += bd.principalDue;
    totalPaid += bd.principalPaid;
    principalOutstanding += bd.principalOutstanding;
    totalFineCharged += bd.fineDue;
    totalFinePaid += bd.finePaid;
    totalFinePending += bd.fineOutstanding;

    if (d.status === 'paid' && bd.fineOutstanding === 0) {
      totalPaidMonths += 1;
    } else {
      unpaidMonthsCount += 1;
    }
  });

  const totalBilled = totalPrincipalBilled + totalFineCharged;
  const totalOutstanding = principalOutstanding + totalFinePending;

  const { billingMonth: activeMonth, billingYear: activeYear } =
    getBillingPeriodFromPaymentDate(referenceDate);
  const activeCycleDue = ledger.find((d) => d.month === activeMonth && d.year === activeYear);

  let currentStatus: DueStatus = 'paid';
  if (activeCycleDue) {
    const activeBd = calculateDueBreakdown(activeCycleDue, shares, referenceDate);
    if (!activeBd.isFullySettled) {
      currentStatus = activeBd.totalPaid > 0 ? 'partial' : 'unpaid';
    } else if (totalOutstanding > 0) {
      currentStatus = 'partial';
    } else {
      currentStatus = 'paid';
    }
  } else if (totalOutstanding > 0) {
    currentStatus = totalPaid > 0 ? 'partial' : 'unpaid';
  }

  const lastPaymentDate =
    existingDues
      .filter((d) => d.paid_at && Number(d.amount_paid) > 0)
      .sort((a, b) => (b.paid_at || '').localeCompare(a.paid_at || ''))[0]?.paid_at || null;

  return {
    totalBilled,
    totalPaid,
    totalPaidMonths,
    totalOutstanding,
    principalOutstanding,
    totalFineCharged,
    totalFinePaid,
    totalFinePending,
    unpaidMonthsCount,
    currentStatus,
    lastPaymentDate,
    monthlyContribution: member.monthly_contribution || shares * 500,
  };
}

export const CLUB_FOUNDING_PERIOD_KEY = 2024 * 100 + 4; // April 2024

/**
 * Returns true if a (month, year) billing cycle is on or after club founding (Apr 2024)
 * and has either already reached its billing cycle relative to referenceDate or already has collections.
 */
export function isBillingPeriodElapsedOrBilled(
  month: number,
  year: number,
  collectedAmount = 0,
  referenceDate: Date = new Date()
): boolean {
  const key = year * 100 + month;
  if (key < CLUB_FOUNDING_PERIOD_KEY && collectedAmount <= 0) {
    return false;
  }
  const { billingMonth, billingYear } = getBillingPeriodFromPaymentDate(referenceDate);
  const activeKey = billingYear * 100 + billingMonth;
  return key <= activeKey || collectedAmount > 0;
}

export interface ClubPoolUnitEconomicsInput {
  totalActiveShares: number;
  totalPrincipalCollected: number;
  totalFineCollected: number;
  totalBankInterest: number;
  totalClubExpenses: number;
  totalBankCharges: number;
  realizedProjectNetPL: number;
  activeProjectsCapital: number;
  netClubAvailableBalance: number;
}

export interface ClubPoolUnitEconomics {
  totalActiveShares: number;
  totalExpensesAndFees: number;
  totalGrossInflows: number;
  totalPoolNetWorth: number;
  principalPerShare: number;
  finePoolPerShare: number;
  interestPerShare: number;
  projectPLPerShare: number;
  expensesAndFeesPerShare: number;
  netCommonPoolPerShare: number;
  netEquityPerShare: number;
  activeProjectCapitalPerShare: number;
  liquidCashPerShare: number;
}

/**
 * Computes cooperative unit economics per active share.
 * Club fines are never credited back to the individual payer's principal;
 * instead 100% of collected fines enter the common club pool and divide by active shares.
 */
export function computeClubPoolUnitEconomics(
  input: ClubPoolUnitEconomicsInput
): ClubPoolUnitEconomics {
  const safeShares = Math.max(1, Math.round(input.totalActiveShares || 0));
  const totalExpensesAndFees =
    Math.max(0, input.totalClubExpenses) + Math.max(0, input.totalBankCharges);
  const totalGrossInflows =
    input.totalPrincipalCollected +
    input.totalFineCollected +
    input.totalBankInterest +
    Math.max(0, input.realizedProjectNetPL);
  const totalPoolNetWorth =
    input.totalPrincipalCollected +
    input.totalFineCollected +
    input.totalBankInterest +
    input.realizedProjectNetPL -
    totalExpensesAndFees;

  const principalPerShare = input.totalPrincipalCollected / safeShares;
  const finePoolPerShare = input.totalFineCollected / safeShares;
  const interestPerShare = input.totalBankInterest / safeShares;
  const projectPLPerShare = input.realizedProjectNetPL / safeShares;
  const expensesAndFeesPerShare = totalExpensesAndFees / safeShares;
  const netCommonPoolPerShare =
    finePoolPerShare + interestPerShare + projectPLPerShare - expensesAndFeesPerShare;
  const netEquityPerShare = totalPoolNetWorth / safeShares;
  const activeProjectCapitalPerShare = input.activeProjectsCapital / safeShares;
  const liquidCashPerShare = input.netClubAvailableBalance / safeShares;

  return {
    totalActiveShares: safeShares,
    totalExpensesAndFees,
    totalGrossInflows,
    totalPoolNetWorth,
    principalPerShare,
    finePoolPerShare,
    interestPerShare,
    projectPLPerShare,
    expensesAndFeesPerShare,
    netCommonPoolPerShare,
    netEquityPerShare,
    activeProjectCapitalPerShare,
    liquidCashPerShare,
  };
}

export interface MemberShareEquityInput {
  memberPrincipalPaid: number;
  memberOwnFinePaid: number;
  memberShares: number;
  memberStatus?: 'active' | 'inactive';
  totalActiveShares: number;
  totalFineCollected: number;
  totalBankInterest: number;
  totalClubExpenses: number;
  totalBankCharges: number;
  realizedProjectNetPL: number;
  activeProjectsCapital: number;
}

export interface MemberShareEquityResult {
  effectiveShares: number;
  totalActiveShares: number;
  shareRatio: number;
  myPrincipalEquity: number;
  myOwnFinePaid: number;
  myTotalCashPaid: number;
  myFinePoolDividend: number;
  myInterestDividend: number;
  myProjectPLShare: number;
  myExpenseAndFeeShare: number;
  myNetCommonPoolAdjustment: number;
  myRawEquityBalance: number;
  myTotalEquityBalance: number;
  myActiveProjectAllocation: number;
  myLiquidEquityBalance: number;
  myNetFineImpact: number;
}

/**
 * Computes an individual member's true cooperative share equity:
 * - Own Principal Paid = `memberPrincipalPaid` (excludes own `fine_paid`)
 * - Shared Fine Pool Dividend = `totalFineCollected * (memberShares / totalActiveShares)`
 * - Plus share of bank interest + realized project P&L, minus share of club expenses & bank charges.
 */
export function computeMemberShareEquity(
  input: MemberShareEquityInput
): MemberShareEquityResult {
  const isActive = input.memberStatus !== 'inactive';
  const safeActiveShares = Math.max(1, Math.round(input.totalActiveShares || 0));
  const effectiveShares = isActive ? Math.max(1, Math.round(input.memberShares || 1)) : 0;
  const shareRatio = isActive ? effectiveShares / safeActiveShares : 0;

  const myPrincipalEquity = Math.max(0, input.memberPrincipalPaid || 0);
  const myOwnFinePaid = Math.max(0, input.memberOwnFinePaid || 0);
  const myTotalCashPaid = myPrincipalEquity + myOwnFinePaid;

  const myFinePoolDividend = Math.round((input.totalFineCollected || 0) * shareRatio);
  const myInterestDividend = Math.round((input.totalBankInterest || 0) * shareRatio);
  const myProjectPLShare = Math.round((input.realizedProjectNetPL || 0) * shareRatio);
  const totalDeductions =
    Math.max(0, input.totalClubExpenses || 0) + Math.max(0, input.totalBankCharges || 0);
  const myExpenseAndFeeShare = Math.round(totalDeductions * shareRatio);

  const myNetCommonPoolAdjustment =
    myFinePoolDividend + myInterestDividend + myProjectPLShare - myExpenseAndFeeShare;
  const myRawEquityBalance = myPrincipalEquity + myNetCommonPoolAdjustment;
  const myTotalEquityBalance = Math.max(0, myRawEquityBalance);
  const myActiveProjectAllocation = Math.round((input.activeProjectsCapital || 0) * shareRatio);
  const myLiquidEquityBalance = myTotalEquityBalance - myActiveProjectAllocation;
  const myNetFineImpact = myFinePoolDividend - myOwnFinePaid;

  return {
    effectiveShares,
    totalActiveShares: safeActiveShares,
    shareRatio,
    myPrincipalEquity,
    myOwnFinePaid,
    myTotalCashPaid,
    myFinePoolDividend,
    myInterestDividend,
    myProjectPLShare,
    myExpenseAndFeeShare,
    myNetCommonPoolAdjustment,
    myRawEquityBalance,
    myTotalEquityBalance,
    myActiveProjectAllocation,
    myLiquidEquityBalance,
    myNetFineImpact,
  };
}

export const CLUB_FOUNDING_DATE = '2024-04-01';

export function buildDatedPoolEvents(
  dues: MonthlyDue[],
  bankDeposits: BankDeposit[],
  clubExpenses: ClubExpense[]
): DatedPoolEvent[] {
  const events: DatedPoolEvent[] = [];

  dues.forEach((d) => {
    const finePaid = Number(d.fine_paid || 0);
    if (finePaid > 0) {
      const fallbackDate = `${d.year}-${String(Math.max(1, Math.min(12, d.month))).padStart(2, '0')}-28`;
      const eventDate = String(d.fine_paid_at || d.paid_at || fallbackDate).slice(0, 10);
      events.push({
        event_type: 'fine',
        event_date: eventDate,
        amount: finePaid,
      });
    }
  });

  bankDeposits.forEach((b) => {
    const amt = Number(b.amount || 0);
    if (amt <= 0) return;
    const type = b.entry_type || 'deposit';
    if (type === 'interest' || type === 'charge') {
      events.push({
        event_type: type,
        event_date: String(b.deposited_at || CLUB_FOUNDING_DATE).slice(0, 10),
        amount: amt,
      });
    }
  });

  clubExpenses.forEach((e) => {
    const amt = Number(e.amount || 0);
    if (amt <= 0) return;
    events.push({
      event_type: 'expense',
      event_date: String(e.expense_date || CLUB_FOUNDING_DATE).slice(0, 10),
      amount: amt,
    });
  });

  return events;
}

export interface DateGatedMemberEquityInput {
  memberJoinDate?: string | null;
  memberPrincipalPaid: number;
  memberOwnFinePaid: number;
  memberShares: number;
  memberStatus?: 'active' | 'inactive';
  totalActiveShares: number;
  cohorts?: ShareCohortMember[];
  projects?: ClubProject[];
  datedPoolEvents?: DatedPoolEvent[];
  // Fallback aggregate totals when datedPoolEvents are not yet loaded
  totalFineCollected: number;
  totalBankInterest: number;
  totalClubExpenses: number;
  totalBankCharges: number;
  realizedProjectNetPL: number;
  activeProjectsCapital: number;
}

export interface DateGatedMemberEquityResult extends MemberShareEquityResult {
  memberJoinDate: string;
  isCohortRestricted: boolean;
  eligibleProjectsCount: number;
  excludedProjectsCount: number;
  excludedInvestmentsCost: number;
  excludedProjectPL: number;
  excludedPoolNetAdjustment: number;
}

/**
 * Join-date gated cooperative equity calculator:
 * Members only participate in investments, project profit/loss, fines, bank interest,
 * and expenses occurring ON OR AFTER their `join_date`. Pre-join events are strictly excluded.
 */
export function computeDateGatedMemberEquity(
  input: DateGatedMemberEquityInput
): DateGatedMemberEquityResult {
  const isActive = input.memberStatus !== 'inactive';
  const safeActiveShares = Math.max(1, Math.round(input.totalActiveShares || 0));
  const effectiveShares = isActive ? Math.max(1, Math.round(input.memberShares || 1)) : 0;
  const shareRatio = isActive ? effectiveShares / safeActiveShares : 0;

  const memberJoinDate = String(input.memberJoinDate || CLUB_FOUNDING_DATE).slice(0, 10);
  const isCohortRestricted = memberJoinDate > CLUB_FOUNDING_DATE;

  const activeCohorts = (input.cohorts || []).filter((c) => c.status !== 'inactive');
  const getEligibleSharesAtDate = (eventDate: string): number => {
    if (activeCohorts.length === 0) return safeActiveShares;
    const sum = activeCohorts.reduce((acc, c) => {
      const cJoin = String(c.join_date || CLUB_FOUNDING_DATE).slice(0, 10);
      return cJoin <= eventDate ? acc + Math.max(1, Math.round(c.shares_count || 1)) : acc;
    }, 0);
    return sum > 0 ? sum : safeActiveShares;
  };

  let rawFinePoolDividend = 0;
  let rawInterestDividend = 0;
  let rawExpenseAndFeeShare = 0;
  let excludedPoolNetAdjustment = 0;

  if (Array.isArray(input.datedPoolEvents)) {
    input.datedPoolEvents.forEach((ev) => {
      const evDate = String(ev.event_date || CLUB_FOUNDING_DATE).slice(0, 10);
      const amt = Number(ev.amount || 0);
      if (amt <= 0) return;

      if (!isActive || memberJoinDate > evDate) {
        if (ev.event_type === 'fine' || ev.event_type === 'interest') {
          excludedPoolNetAdjustment += amt;
        } else {
          excludedPoolNetAdjustment -= amt;
        }
        return;
      }

      const eligibleShares = getEligibleSharesAtDate(evDate);
      const ratio = effectiveShares / eligibleShares;

      if (ev.event_type === 'fine') rawFinePoolDividend += amt * ratio;
      else if (ev.event_type === 'interest') rawInterestDividend += amt * ratio;
      else rawExpenseAndFeeShare += amt * ratio;
    });
  } else {
    // Graceful fallback only if dated events haven't been returned by remote RPC yet
    rawFinePoolDividend = (input.totalFineCollected || 0) * shareRatio;
    rawInterestDividend = (input.totalBankInterest || 0) * shareRatio;
    rawExpenseAndFeeShare =
      (Math.max(0, input.totalClubExpenses || 0) + Math.max(0, input.totalBankCharges || 0)) *
      shareRatio;
  }

  let rawProjectPLShare = 0;
  let rawActiveProjectAllocation = 0;
  let eligibleProjectsCount = 0;
  let excludedProjectsCount = 0;
  let excludedInvestmentsCost = 0;
  let excludedProjectPL = 0;

  if (Array.isArray(input.projects)) {
    input.projects.forEach((proj) => {
      const pDate = String(proj.purchase_date || CLUB_FOUNDING_DATE).slice(0, 10);
      const extraCost = (proj.project_expenses || []).reduce(
        (s, item) => s + Number(item.amount || 0),
        0
      );
      const totalCost = Number(proj.purchase_price || 0) + extraCost;
      const saleAmount = Number(proj.sale_amount || 0);
      const isClosed = proj.status !== 'active';
      const realizedPL = isClosed ? saleAmount - totalCost : 0;
      const activeCapital = !isClosed ? Math.max(0, totalCost - saleAmount) : 0;

      if (!isActive || memberJoinDate > pDate) {
        excludedProjectsCount += 1;
        excludedInvestmentsCost += totalCost;
        excludedProjectPL += realizedPL;
        return;
      }

      eligibleProjectsCount += 1;
      const eligibleShares = getEligibleSharesAtDate(pDate);
      const ratio = effectiveShares / eligibleShares;

      rawProjectPLShare += realizedPL * ratio;
      rawActiveProjectAllocation += activeCapital * ratio;
    });
  } else {
    rawProjectPLShare = (input.realizedProjectNetPL || 0) * shareRatio;
    rawActiveProjectAllocation = (input.activeProjectsCapital || 0) * shareRatio;
  }

  const myPrincipalEquity = Math.max(0, input.memberPrincipalPaid || 0);
  const myOwnFinePaid = Math.max(0, input.memberOwnFinePaid || 0);
  const myTotalCashPaid = myPrincipalEquity + myOwnFinePaid;

  const myFinePoolDividend = Math.round(rawFinePoolDividend);
  const myInterestDividend = Math.round(rawInterestDividend);
  const myProjectPLShare = Math.round(rawProjectPLShare);
  const myExpenseAndFeeShare = Math.round(rawExpenseAndFeeShare);
  const myNetCommonPoolAdjustment =
    myFinePoolDividend + myInterestDividend + myProjectPLShare - myExpenseAndFeeShare;
  const myRawEquityBalance = myPrincipalEquity + myNetCommonPoolAdjustment;
  const myTotalEquityBalance = Math.max(0, myRawEquityBalance);
  const myActiveProjectAllocation = Math.round(rawActiveProjectAllocation);
  const myLiquidEquityBalance = myTotalEquityBalance - myActiveProjectAllocation;
  const myNetFineImpact = myFinePoolDividend - myOwnFinePaid;

  return {
    effectiveShares,
    totalActiveShares: safeActiveShares,
    shareRatio,
    myPrincipalEquity,
    myOwnFinePaid,
    myTotalCashPaid,
    myFinePoolDividend,
    myInterestDividend,
    myProjectPLShare,
    myExpenseAndFeeShare,
    myNetCommonPoolAdjustment,
    myRawEquityBalance,
    myTotalEquityBalance,
    myActiveProjectAllocation,
    myLiquidEquityBalance,
    myNetFineImpact,
    memberJoinDate,
    isCohortRestricted,
    eligibleProjectsCount,
    excludedProjectsCount,
    excludedInvestmentsCost: Math.round(excludedInvestmentsCost),
    excludedProjectPL: Math.round(excludedProjectPL),
    excludedPoolNetAdjustment: Math.round(excludedPoolNetAdjustment),
  };
}

