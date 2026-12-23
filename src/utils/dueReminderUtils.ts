import { Member, MonthlyDue } from '../types';
import { getDhakaTodayParts } from './birthdayUtils';
import {
  buildMemberCompleteLedger,
  calculateDueBreakdown,
  FINE_PER_SHARE,
  getBillingPeriodFromPaymentDate,
  getDueDeadline,
  MONTHLY_DEADLINE_DAY,
  parseLocalDate,
} from './fineCalculator';
import { formatBDT, getMonthName, SHORT_MONTH_NAMES } from './formatters';

export const DUE_REMINDER_SCHEDULE_DAYS = [1, 5, 10, 12] as const;
export type DueReminderScheduleDay = (typeof DUE_REMINDER_SCHEDULE_DAYS)[number];

export interface DueMilestoneInfo {
  milestoneDay: DueReminderScheduleDay;
  noticeNumber: 1 | 2 | 3 | 4;
  urgency: 'opening' | 'mid' | 'urgent' | 'final';
  label: string;
  banglaLabel: string;
  daysUntilDeadline: number;
}

export interface UnpaidMemberReminderTarget {
  member: Member;
  billingMonth: number;
  billingYear: number;
  amountDue: number;
  amountPaid: number;
  principalOutstanding: number;
  potentialFine: number;
  sharesCount: number;
  status: 'unpaid' | 'partial';
}

export interface MemberPeriodDueItem {
  billingMonth: number;
  billingYear: number;
  periodLabel: string;
  shortLabel: string;
  sharesCount: number;
  principalDue: number;
  principalPaid: number;
  principalOutstanding: number;
  fineDue: number;
  finePaid: number;
  fineOutstanding: number;
  totalOutstanding: number;
  isPreviousMonth: boolean;
  isLate: boolean;
  status: 'unpaid' | 'partial';
}

export interface ConsolidatedMemberReminderTarget {
  member: Member;
  billingMonth: number;
  billingYear: number;
  sharesCount: number;
  previousMonths: MemberPeriodDueItem[];
  currentMonthItem: MemberPeriodDueItem | null;
  allUnpaidMonths: MemberPeriodDueItem[];
  principalUnpaidMonths: MemberPeriodDueItem[];
  fineOnlyMonths: MemberPeriodDueItem[];
  previousPrincipalUnpaidMonths: MemberPeriodDueItem[];
  previousFineOnlyMonths: MemberPeriodDueItem[];
  unpaidInstallmentMonthCount: number;
  fineOnlyMonthCount: number;
  previousPrincipalOutstanding: number;
  previousFineOutstanding: number;
  previousTotalOutstanding: number;
  currentPrincipalOutstanding: number;
  currentFineOutstanding: number;
  currentTotalOutstanding: number;
  potentialCurrentFine: number;
  grandPrincipalOutstanding: number;
  grandFineOutstanding: number;
  grandTotalOutstanding: number;
  hasPreviousArrears: boolean;
  hasCurrentDue: boolean;
  status: 'unpaid' | 'partial';
}

export function getActiveDueMilestone(dhakaDay: number): DueMilestoneInfo | null {
  if (dhakaDay < 1 || dhakaDay > MONTHLY_DEADLINE_DAY) return null;

  const daysUntilDeadline = Math.max(0, MONTHLY_DEADLINE_DAY - dhakaDay);

  if (dhakaDay === 12) {
    return {
      milestoneDay: 12,
      noticeNumber: 4,
      urgency: 'final',
      label: 'Final Notice (12th Deadline Today)',
      banglaLabel: 'শেষ সময় আজ ১২ তারিখ',
      daysUntilDeadline: 0,
    };
  }
  if (dhakaDay >= 10) {
    return {
      milestoneDay: 10,
      noticeNumber: 3,
      urgency: 'urgent',
      label: '3rd Reminder (10th — 2 Days Left)',
      banglaLabel: 'তৃতীয় নোটিশ (১০ তারিখ)',
      daysUntilDeadline,
    };
  }
  if (dhakaDay >= 5) {
    return {
      milestoneDay: 5,
      noticeNumber: 2,
      urgency: 'mid',
      label: '2nd Reminder (5th of Month)',
      banglaLabel: 'দ্বিতীয় নোটিশ (৫ তারিখ)',
      daysUntilDeadline,
    };
  }
  return {
    milestoneDay: 1,
    noticeNumber: 1,
    urgency: 'opening',
    label: '1st Notice (1st of Month)',
    banglaLabel: 'প্রথম নোটিশ (১ তারিখ)',
    daysUntilDeadline,
  };
}

export function getCurrentDhakaCollectionTarget(refDate: Date = new Date()): {
  dhakaYear: number;
  dhakaMonth: number;
  dhakaDay: number;
  billingMonth: number;
  billingYear: number;
  milestone: DueMilestoneInfo | null;
} {
  const today = getDhakaTodayParts(refDate);
  const dhakaLocalDate = new Date(today.year, today.month - 1, today.day);
  const { billingMonth, billingYear } = getBillingPeriodFromPaymentDate(dhakaLocalDate);
  return {
    dhakaYear: today.year,
    dhakaMonth: today.month,
    dhakaDay: today.day,
    billingMonth,
    billingYear,
    milestone: getActiveDueMilestone(today.day),
  };
}

export function isMemberUnpaidForPeriod(
  member: Member,
  monthlyDues: MonthlyDue[],
  billingMonth: number,
  billingYear: number,
  refDate: Date = new Date()
): UnpaidMemberReminderTarget | null {
  if (member.status !== 'active') return null;

  const targetPeriodKey = billingYear * 100 + billingMonth;
  const joinParsed = parseLocalDate(member.join_date || '2024-04-01');
  const joinPeriodKey = joinParsed.getFullYear() * 100 + (joinParsed.getMonth() + 1);
  if (joinPeriodKey > targetPeriodKey) return null;

  const sharesCount = Math.max(1, Number(member.shares_count || 1));
  const defaultContribution = Number(member.monthly_contribution || sharesCount * 500);
  const existing = monthlyDues.find(
    (d) =>
      d.member_id === member.id &&
      Number(d.month) === billingMonth &&
      Number(d.year) === billingYear
  );

  if (!existing) {
    return {
      member,
      billingMonth,
      billingYear,
      amountDue: defaultContribution,
      amountPaid: 0,
      principalOutstanding: defaultContribution,
      potentialFine: sharesCount * FINE_PER_SHARE,
      sharesCount,
      status: 'unpaid',
    };
  }

  const bd = calculateDueBreakdown(existing, sharesCount, refDate);
  if (existing.status === 'paid' && bd.totalOutstanding <= 0) {
    return null;
  }
  if (bd.totalOutstanding <= 0) {
    return null;
  }

  return {
    member,
    billingMonth,
    billingYear,
    amountDue: bd.principalDue,
    amountPaid: bd.principalPaid,
    principalOutstanding: bd.principalOutstanding,
    potentialFine: sharesCount * FINE_PER_SHARE,
    sharesCount,
    status: bd.totalPaid > 0 ? 'partial' : 'unpaid',
  };
}

export function getUnpaidMembersForPeriod(
  members: Member[],
  monthlyDues: MonthlyDue[],
  billingMonth: number,
  billingYear: number,
  refDate: Date = new Date()
): UnpaidMemberReminderTarget[] {
  const targets: UnpaidMemberReminderTarget[] = [];

  members.forEach((m) => {
    const res = isMemberUnpaidForPeriod(m, monthlyDues, billingMonth, billingYear, refDate);
    if (res) targets.push(res);
  });

  return targets.sort((a, b) => a.member.member_code.localeCompare(b.member.member_code));
}

/**
 * Builds consolidated multi-month arrears (all previous unpaid/fined months + selected current cycle)
 * for each active member so members with multiple months due receive ONE unified notice instead of separate messages.
 */
export function getConsolidatedUnpaidMembers(params: {
  members: Member[];
  monthlyDues: MonthlyDue[];
  billingMonth: number;
  billingYear: number;
  includePreviousMonths?: boolean;
  refDate?: Date;
}): ConsolidatedMemberReminderTarget[] {
  const {
    members,
    monthlyDues,
    billingMonth,
    billingYear,
    includePreviousMonths = true,
    refDate = new Date(),
  } = params;

  const targetPeriodKey = billingYear * 100 + billingMonth;
  const duesByMember = new Map<string, MonthlyDue[]>();
  monthlyDues.forEach((d) => {
    const list = duesByMember.get(d.member_id);
    if (list) list.push(d);
    else duesByMember.set(d.member_id, [d]);
  });

  const targets: ConsolidatedMemberReminderTarget[] = [];

  members.forEach((member) => {
    if (member.status !== 'active') return;

    const joinParsed = parseLocalDate(member.join_date || '2024-04-01');
    const joinPeriodKey = joinParsed.getFullYear() * 100 + (joinParsed.getMonth() + 1);
    if (joinPeriodKey > targetPeriodKey) return;

    const sharesCount = Math.max(1, Number(member.shares_count || 1));
    const memberDues = duesByMember.get(member.id) || [];
    const ledger = buildMemberCompleteLedger(member, memberDues, refDate);

    // Ensure the selected billingMonth/Year is evaluated even if it is slightly ahead of current active period
    const hasTargetInLedger = ledger.some(
      (r) => Number(r.month) === billingMonth && Number(r.year) === billingYear
    );
    const evaluatedLedger = [...ledger];
    if (!hasTargetInLedger) {
      const defaultContribution = Number(member.monthly_contribution || sharesCount * 500);
      evaluatedLedger.push({
        id: `virtual-${member.id}-${billingYear}-${billingMonth}`,
        member_id: member.id,
        member,
        month: billingMonth,
        year: billingYear,
        amount_due: defaultContribution,
        amount_paid: 0,
        fine_due: 0,
        fine_paid: 0,
        status: 'unpaid',
        paid_at: null,
        isVirtual: true,
      });
    }

    const previousMonths: MemberPeriodDueItem[] = [];
    let currentMonthItem: MemberPeriodDueItem | null = null;

    for (const row of evaluatedLedger) {
      const mNum = Number(row.month);
      const yNum = Number(row.year);
      const rowKey = yNum * 100 + mNum;

      if (rowKey > targetPeriodKey) continue;
      if (!includePreviousMonths && rowKey < targetPeriodKey) continue;

      const bd = calculateDueBreakdown(row, sharesCount, refDate);
      if (bd.totalOutstanding <= 0) continue;

      const item: MemberPeriodDueItem = {
        billingMonth: mNum,
        billingYear: yNum,
        periodLabel: `${getMonthName(mNum)} ${yNum}`,
        shortLabel: `${SHORT_MONTH_NAMES[mNum - 1] || mNum} '${String(yNum).slice(-2)}`,
        sharesCount,
        principalDue: bd.principalDue,
        principalPaid: bd.principalPaid,
        principalOutstanding: bd.principalOutstanding,
        fineDue: bd.fineDue,
        finePaid: bd.finePaid,
        fineOutstanding: bd.fineOutstanding,
        totalOutstanding: bd.totalOutstanding,
        isPreviousMonth: rowKey < targetPeriodKey,
        isLate: bd.isLate,
        status: bd.totalPaid > 0 ? 'partial' : 'unpaid',
      };

      if (rowKey < targetPeriodKey) {
        previousMonths.push(item);
      } else if (rowKey === targetPeriodKey) {
        currentMonthItem = item;
      }
    }

    if (previousMonths.length === 0 && !currentMonthItem) {
      return;
    }

    // Sort previous months chronologically (oldest -> newest)
    previousMonths.sort(
      (a, b) => a.billingYear * 100 + a.billingMonth - (b.billingYear * 100 + b.billingMonth)
    );

    const allUnpaidMonths: MemberPeriodDueItem[] = currentMonthItem
      ? [...previousMonths, currentMonthItem]
      : [...previousMonths];

    // Separate real unpaid monthly installments from already-paid months that only carry a late fine
    const principalUnpaidMonths = allUnpaidMonths.filter((m) => m.principalOutstanding > 0);
    const fineOnlyMonths = allUnpaidMonths.filter(
      (m) => m.principalOutstanding <= 0 && m.fineOutstanding > 0
    );
    const previousPrincipalUnpaidMonths = previousMonths.filter((m) => m.principalOutstanding > 0);
    const previousFineOnlyMonths = previousMonths.filter(
      (m) => m.principalOutstanding <= 0 && m.fineOutstanding > 0
    );

    const previousPrincipalOutstanding = previousMonths.reduce(
      (sum, item) => sum + item.principalOutstanding,
      0
    );
    const previousFineOutstanding = previousMonths.reduce(
      (sum, item) => sum + item.fineOutstanding,
      0
    );
    const previousTotalOutstanding = previousMonths.reduce(
      (sum, item) => sum + item.totalOutstanding,
      0
    );

    const currentPrincipalOutstanding = currentMonthItem ? currentMonthItem.principalOutstanding : 0;
    const currentFineOutstanding = currentMonthItem ? currentMonthItem.fineOutstanding : 0;
    const currentTotalOutstanding = currentMonthItem ? currentMonthItem.totalOutstanding : 0;

    const grandPrincipalOutstanding = previousPrincipalOutstanding + currentPrincipalOutstanding;
    const grandFineOutstanding = previousFineOutstanding + currentFineOutstanding;
    const grandTotalOutstanding = previousTotalOutstanding + currentTotalOutstanding;

    const hasPartialMonth = allUnpaidMonths.some((m) => m.status === 'partial');

    targets.push({
      member,
      billingMonth,
      billingYear,
      sharesCount,
      previousMonths,
      currentMonthItem,
      allUnpaidMonths,
      principalUnpaidMonths,
      fineOnlyMonths,
      previousPrincipalUnpaidMonths,
      previousFineOnlyMonths,
      unpaidInstallmentMonthCount: principalUnpaidMonths.length,
      fineOnlyMonthCount: fineOnlyMonths.length,
      previousPrincipalOutstanding,
      previousFineOutstanding,
      previousTotalOutstanding,
      currentPrincipalOutstanding,
      currentFineOutstanding,
      currentTotalOutstanding,
      potentialCurrentFine: sharesCount * FINE_PER_SHARE,
      grandPrincipalOutstanding,
      grandFineOutstanding,
      grandTotalOutstanding,
      hasPreviousArrears: previousMonths.length > 0,
      hasCurrentDue: currentMonthItem !== null && currentMonthItem.principalOutstanding > 0,
      status: hasPartialMonth ? 'partial' : 'unpaid',
    });
  });

  return targets.sort((a, b) => a.member.member_code.localeCompare(b.member.member_code));
}

export function buildDueReminderDedupKey(
  billingYear: number,
  billingMonth: number,
  milestoneDay: number,
  memberId: string
): string {
  return `due-rem-${billingYear}-${String(billingMonth).padStart(2, '0')}-d${milestoneDay}-${memberId}`;
}

export function buildDueReminderCopy(params: {
  memberName: string;
  memberCode: string;
  billingMonth: number;
  billingYear: number;
  amountOutstanding: number;
  potentialFine: number;
  milestone?: DueMilestoneInfo | null;
  customNote?: string;
}): {
  title: string;
  message: string;
  emailSubject: string;
  emailText: string;
} {
  const periodLabel = `${getMonthName(params.billingMonth)} ${params.billingYear}`;
  const { deadlineMonth } = getDueDeadline(params.billingMonth, params.billingYear);
  const deadlineLabel = `${MONTHLY_DEADLINE_DAY} ${getMonthName(deadlineMonth)}`;
  const amtText = formatBDT(params.amountOutstanding);
  const fineText = formatBDT(params.potentialFine);
  const noticeTag = params.milestone ? params.milestone.banglaLabel : 'মাসিক সঞ্চয় রিমাইন্ডার';

  let title = `বকেয়া কিস্তি রিমাইন্ডার (${periodLabel})`;
  let message = `${params.memberName} (${params.memberCode}), আপনার ${periodLabel} মাসের ${amtText} কিস্তি এখনো পরিশোধ হয়নি। জরিমানা (${fineText}) এড়াতে ${deadlineLabel}-এর মধ্যে জমা দিন।`;

  if (params.milestone?.milestoneDay === 12) {
    title = `শেষ নোটিশ: আজ ${deadlineLabel} কিস্তির শেষ দিন!`;
    message = `জরুরি নোটিশ (${params.memberName}): আজ ${deadlineLabel} ${periodLabel} মাসের ${amtText} কিস্তি পরিশোধের শেষ সময়। আজকের মধ্যে জমা না দিলে ${fineText} জরিমানা যুক্ত হবে।`;
  } else if (params.milestone?.milestoneDay === 10) {
    title = `জরুরি রিমাইন্ডার: কিস্তির আর ২ দিন বাকি (${periodLabel})`;
    message = `${params.memberName} (${params.memberCode}), ${periodLabel} মাসের ${amtText} কিস্তি পরিশোধের শেষ সময় ${deadlineLabel} (মাত্র ২ দিন বাকি)। অনুগ্রহ করে দ্রুত পরিশোধ করুন।`;
  } else if (params.milestone?.milestoneDay === 5) {
    title = `২য় রিমাইন্ডার: ${periodLabel} মাসের কিস্তি (${amtText})`;
    message = `${params.memberName} (${params.memberCode}), ${periodLabel} মাসের ${amtText} মাসিক সঞ্চয় ${deadlineLabel}-এর মধ্যে পরিশোধ করার জন্য বিনীত অনুরোধ রইল।`;
  } else if (params.milestone?.milestoneDay === 1) {
    title = `১ম নোটিশ: ${periodLabel} মাসের কিস্তি জমা শুরু`;
    message = `আসসালামু আলাইকুম ${params.memberName}, ${periodLabel} মাসের ${amtText} সঞ্চয় ${deadlineLabel}-এর মধ্যে পরিশোধ করে জরিমানা মুক্ত থাকুন।`;
  }

  if (params.customNote?.trim()) {
    message = `${message} (${params.customNote.trim()})`;
  }

  const emailSubject = `[Bondhon 2017] ${noticeTag} — ${periodLabel} Dues (${amtText})`;
  const emailText = [
    `আসসালামু আলাইকুম / শুভেচ্ছা ${params.memberName} (${params.memberCode}),`,
    ``,
    `বন্ধুত্ব সমবায় সমিতি (Bondhon 2017)-এর ${periodLabel} মাসের কিস্তি (${amtText}) এখনো বকেয়া রয়েছে।`,
    `সমিতির নিয়ম অনুযায়ী জরিমানা (${fineText}) এড়াতে আগামী ${deadlineLabel}-এর মধ্যে আপনার কিস্তি পরিশোধ করার জন্য বিশেষভাবে অনুরোধ করা যাচ্ছে।`,
    `💳 পরিশোধ মাধ্যম: 01959948542 (bKash/Nagad/Rocket · খরচসহ) অথবা সোনালী ব্যাংক: 2102201027292`,
    params.customNote?.trim() ? `\nঅতিরিক্ত বার্তা: ${params.customNote.trim()}` : '',
    ``,
    `আপনার হিসাব ও রসিদ দেখতে লগইন করুন: https://bondon2017.netlify.app/login`,
    ``,
    `ধন্যবাদান্তে,`,
    `কোষাধ্যক্ষ ও পরিচালনা পর্ষদ`,
    `বন্ধুত্ব সমবায় সমিতি (Bondhon 2017)`,
  ]
    .filter(Boolean)
    .join('\n');

  return { title, message, emailSubject, emailText };
}

/**
 * Generates ONE clean consolidated Bangla notice (In-App + WhatsApp + Email)
 * combining all previous unpaid months (with জরিমানা) and the current billing month.
 */
export function buildConsolidatedDueReminderCopy(params: {
  target: ConsolidatedMemberReminderTarget;
  milestone?: DueMilestoneInfo | null;
  customNote?: string;
}): {
  title: string;
  message: string;
  emailSubject: string;
  emailText: string;
} {
  const { target, milestone, customNote } = params;
  const currentPeriodLabel = `${getMonthName(target.billingMonth)} ${target.billingYear}`;
  const { deadlineMonth } = getDueDeadline(target.billingMonth, target.billingYear);
  const deadlineLabel = `${MONTHLY_DEADLINE_DAY} ${getMonthName(deadlineMonth)}`;

  // Single current-month only case -> clean single-month notice
  if (!target.hasPreviousArrears && target.currentMonthItem && target.currentFineOutstanding === 0) {
    return buildDueReminderCopy({
      memberName: target.member.full_name,
      memberCode: target.member.member_code,
      billingMonth: target.billingMonth,
      billingYear: target.billingYear,
      amountOutstanding: target.currentPrincipalOutstanding,
      potentialFine: target.potentialCurrentFine,
      milestone,
      customNote,
    });
  }

  const grandTotalText = formatBDT(target.grandTotalOutstanding);
  const grandPrincipalText = formatBDT(target.grandPrincipalOutstanding);
  const grandFineText = formatBDT(target.grandFineOutstanding);
  const installmentCount = target.unpaidInstallmentMonthCount;
  const fineOnlyList = target.fineOnlyMonths.map((fm) => fm.shortLabel).join(', ');
  const fineMonthsAllList = target.allUnpaidMonths
    .filter((m) => m.fineOutstanding > 0)
    .map((m) => m.shortLabel)
    .join(', ');

  const urgencyPrefix =
    milestone?.milestoneDay === 12
      ? 'শেষ নোটিশ · '
      : milestone?.milestoneDay === 10
      ? 'জরুরি নোটিশ · '
      : '';

  // Case A: All monthly installments are PAID — only late fine balance remains!
  if (installmentCount === 0 && target.grandFineOutstanding > 0) {
    const title = `${urgencyPrefix}বিলম্ব জরিমানা বকেয়া রিমাইন্ডার (${grandFineText})`;
    let message = `আসসালামু আলাইকুম ${target.member.full_name} (${target.member.member_code}), আপনার সকল মাসিক কিস্তি পরিশোধিত রয়েছে। শুধুমাত্র বিলম্ব জরিমানা বাবদ ${grandFineText}${
      fineMonthsAllList ? ` (${fineMonthsAllList})` : ''
    } বকেয়া আছে। অনুগ্রহ করে সুবিধাজনক সময়ে পরিশোধ করার অনুরোধ রইল।`;

    if (customNote?.trim()) {
      message = `${message} (${customNote.trim()})`;
    }

    const emailSubject = `[Bondhon 2017] বিলম্ব জরিমানা বকেয়া রিমাইন্ডার (${grandFineText})`;
    const lines: string[] = [
      `আসসালামু আলাইকুম / শুভেচ্ছা ${target.member.full_name} (${target.member.member_code}),`,
      ``,
      `আপনার নিয়মিত মাসিক কিস্তিগুলো পরিশোধ করার জন্য আন্তরিক ধন্যবাদ।`,
      `তবে নিম্নোক্ত মাসের বিলম্ব জরিমানা বাবদ মোট ${grandFineText} এখনো বকেয়া রয়েছে (এটি অতিরিক্ত কোনো মাসের কিস্তি নয়):`,
      ``,
    ];
    target.fineOnlyMonths.forEach((fm) => {
      lines.push(`• ${fm.periodLabel}: বিলম্ব জরিমানা ${formatBDT(fm.fineOutstanding)} (মূল কিস্তি পরিশোধিত)`);
    });
    lines.push(``);
    lines.push(`💰 সর্বমোট পরিশোধযোগ্য জরিমানা: ${grandFineText}`);
    if (customNote?.trim()) {
      lines.push(``);
      lines.push(`অতিরিক্ত বার্তা: ${customNote.trim()}`);
    }
    lines.push(``);
    lines.push(`💳 পরিশোধ মাধ্যম: 01959948542 (bKash/Nagad/Rocket · খরচসহ) অথবা সোনালী ব্যাংক: 2102201027292`);
    lines.push(`আপনার বিস্তারিত হিসাব ও রসিদ দেখতে লগইন করুন:`);
    lines.push(`https://bondon2017.netlify.app/login`);
    lines.push(``);
    lines.push(`ধন্যবাদান্তে,`);
    lines.push(`কোষাধ্যক্ষ ও পরিচালনা পর্ষদ`);
    lines.push(`বন্ধুত্ব সমবায় সমিতি (Bondhon 2017)`);

    return { title, message, emailSubject, emailText: lines.join('\n') };
  }

  const title =
    installmentCount > 1 || target.previousPrincipalUnpaidMonths.length > 0
      ? `${urgencyPrefix}সমন্বিত বকেয়া নোটিশ (${installmentCount} মাস কিস্তি${
          target.grandFineOutstanding > 0 ? ' ও জরিমানা' : ''
        } · ${grandTotalText})`
      : `${urgencyPrefix}বকেয়া রিমাইন্ডার (${currentPeriodLabel}${
          target.grandFineOutstanding > 0 ? ' ও জরিমানা' : ''
        } · ${grandTotalText})`;

  // Concise, crystal-clear In-App message (NEVER counts fine-only months as unpaid months!)
  const summaryParts: string[] = [];
  if (target.previousPrincipalUnpaidMonths.length > 0) {
    const prevPrincipalList = target.previousPrincipalUnpaidMonths
      .map((pm) => pm.shortLabel)
      .join(', ');
    summaryParts.push(
      `পূর্ববর্তী মাসিক কিস্তি ${target.previousPrincipalUnpaidMonths.length} মাস (${prevPrincipalList}): ${formatBDT(
        target.previousPrincipalOutstanding
      )}`
    );
  }
  if (target.currentMonthItem && target.currentMonthItem.principalOutstanding > 0) {
    const curDeadlineNote =
      target.currentFineOutstanding > 0
        ? ''
        : ` (জরিমানা মুক্ত শেষ সময়: ${deadlineLabel})`;
    summaryParts.push(
      `চলতি ${currentPeriodLabel} কিস্তি: ${formatBDT(
        target.currentPrincipalOutstanding
      )}${curDeadlineNote}`
    );
  }
  if (target.grandFineOutstanding > 0) {
    summaryParts.push(
      `আলাদা বিলম্ব জরিমানা${fineMonthsAllList ? ` (${fineMonthsAllList})` : ''}: ${grandFineText}`
    );
  }

  const fineOnlyClarifier =
    fineOnlyList.length > 0
      ? ` উল্লেখ্য, ${fineOnlyList}-এর মূল কিস্তি পরিশোধিত রয়েছে; শুধুমাত্র বিলম্ব জরিমানা বকেয়া আছে।`
      : '';

  let message = `আসসালামু আলাইকুম ${target.member.full_name} (${target.member.member_code}), আপনার ${installmentCount} মাসের মূল কিস্তি বকেয়া রয়েছে — ${summaryParts.join(
    ', '
  )}। সর্বমোট পরিশোধযোগ্য: ${grandTotalText}।${fineOnlyClarifier}`;

  if (customNote?.trim()) {
    message = `${message} (${customNote.trim()})`;
  }

  const emailSubject = `[Bondhon 2017] বকেয়া হিসাব বিবরণী — ${installmentCount} মাস কিস্তি${
    target.grandFineOutstanding > 0 ? ' + জরিমানা' : ''
  } (${grandTotalText})`;

  const lines: string[] = [
    `আসসালামু আলাইকুম / শুভেচ্ছা ${target.member.full_name} (${target.member.member_code}),`,
    ``,
    `বন্ধুত্ব সমবায় সমিতি (Bondhon 2017)-এ আপনার বকেয়া হিসাবের স্পষ্ট বিবরণ নিচে দেওয়া হলো:`,
  ];

  if (target.previousPrincipalUnpaidMonths.length > 0) {
    lines.push(``);
    lines.push(`📌 বকেয়া মাসিক কিস্তি (${target.previousPrincipalUnpaidMonths.length} মাস):`);
    target.previousPrincipalUnpaidMonths.forEach((pm) => {
      lines.push(`• ${pm.periodLabel}: মূল কিস্তি ${formatBDT(pm.principalOutstanding)}`);
    });
  }

  if (target.currentMonthItem && target.currentMonthItem.principalOutstanding > 0) {
    lines.push(``);
    lines.push(`📌 চলতি মাসের কিস্তি (${currentPeriodLabel}):`);
    if (target.currentFineOutstanding > 0) {
      lines.push(`• মূল কিস্তি: ${formatBDT(target.currentPrincipalOutstanding)}`);
    } else {
      lines.push(
        `• মূল কিস্তি: ${formatBDT(target.currentPrincipalOutstanding)} (জরিমানা ছাড়া শেষ সময়: ${deadlineLabel})`
      );
      if (milestone?.milestoneDay === 12) {
        lines.push(
          `⚠️ আজ ${deadlineLabel} শেষ দিন — আজকের মধ্যে জমা না দিলে আরও ${formatBDT(
            target.potentialCurrentFine
          )} জরিমানা যুক্ত হবে।`
        );
      }
    }
  }

  if (target.grandFineOutstanding > 0) {
    lines.push(``);
    lines.push(`📌 বিলম্ব জরিমানা বকেয়া (আলাদা হিসাব — অতিরিক্ত মাস নয়):`);
    target.allUnpaidMonths
      .filter((m) => m.fineOutstanding > 0)
      .forEach((fm) => {
        const statusHint =
          fm.principalOutstanding <= 0 ? ' (মূল কিস্তি পরিশোধিত)' : '';
        lines.push(`• ${fm.periodLabel}: জরিমানা ${formatBDT(fm.fineOutstanding)}${statusHint}`);
      });
  }

  lines.push(``);
  lines.push(
    `💰 সর্বমোট পরিশোধযোগ্য: ${grandTotalText} (মূল কিস্তি ${grandPrincipalText}${
      target.grandFineOutstanding > 0 ? ` + বিলম্ব জরিমানা ${grandFineText}` : ''
    })`
  );

  if (customNote?.trim()) {
    lines.push(``);
    lines.push(`অতিরিক্ত বার্তা: ${customNote.trim()}`);
  }

  lines.push(``);
  lines.push(`💳 পরিশোধ মাধ্যম: 01959948542 (bKash/Nagad/Rocket · খরচসহ) অথবা সোনালী ব্যাংক: 2102201027292`);
  lines.push(`আপনার বিস্তারিত হিসাব ও রসিদ দেখতে লগইন করুন:`);
  lines.push(`https://bondon2017.netlify.app/login`);
  lines.push(``);
  lines.push(`ধন্যবাদান্তে,`);
  lines.push(`কোষাধ্যক্ষ ও পরিচালনা পর্ষদ`);
  lines.push(`বন্ধুত্ব সমবায় সমিতি (Bondhon 2017)`);

  return {
    title,
    message,
    emailSubject,
    emailText: lines.join('\n'),
  };
}

export function getMilestonePresetByDay(
  day: DueReminderScheduleDay
): DueMilestoneInfo {
  return getActiveDueMilestone(day) as DueMilestoneInfo;
}

export function buildNoticeTextAndSubject(params: {
  billingMonth: number;
  billingYear: number;
  milestone?: DueMilestoneInfo | null;
  includePreviousMonths?: boolean;
  customNote?: string;
}): { subject: string; body: string } {
  const periodLabel = `${getMonthName(params.billingMonth)} ${params.billingYear}`;
  const { deadlineMonth } = getDueDeadline(params.billingMonth, params.billingYear);
  const deadlineLabel = `${MONTHLY_DEADLINE_DAY} ${getMonthName(deadlineMonth)}`;
  const noticeTag = params.milestone ? params.milestone.banglaLabel : 'মাসিক সঞ্চয় রিমাইন্ডার';
  const includePrev = params.includePreviousMonths !== false;

  let headline = `বন্ধুত্ব সমবায় সমিতি (Bondhon 2017)-এর ${periodLabel} মাসের নির্ধারিত মাসিক কিস্তি এখনো পরিশোধ হয়নি।`;
  if (params.milestone?.milestoneDay === 12) {
    headline = `আজ ${deadlineLabel} — ${periodLabel} মাসের কিস্তি পরিশোধের শেষ দিন! আজকের মধ্যে জমা না দিলে প্রতি শেয়ারে ৫০ টাকা জরিমানা যুক্ত হবে।`;
  } else if (params.milestone?.milestoneDay === 10) {
    headline = `${periodLabel} মাসের কিস্তি পরিশোধের শেষ সময় ${deadlineLabel} (আর মাত্র ২ দিন বাকি)। জরিমানা এড়াতে অনুগ্রহ করে দ্রুত পরিশোধ করুন।`;
  } else if (params.milestone?.milestoneDay === 5) {
    headline = `${periodLabel} মাসের মাসিক সঞ্চয় ${deadlineLabel}-এর মধ্যে পরিশোধ করার জন্য ২য় রিমাইন্ডার দেওয়া হলো।`;
  } else if (params.milestone?.milestoneDay === 1) {
    headline = `${periodLabel} মাসের মাসিক সঞ্চয় সংগ্রহ শুরু হয়েছে। জরিমানা মুক্ত থাকতে আগামী ${deadlineLabel}-এর মধ্যে আপনার কিস্তি জমা দিন।`;
  }

  const arrearsLine = includePrev
    ? `আপনার যদি পূর্ববর্তী কোনো মাসের কিস্তি ও জরিমানা বকেয়া থাকে, তবে তা চলতি ${periodLabel} মাসের কিস্তির সাথে সমন্বিতভাবে একসাথে পরিশোধ করার জন্য অনুরোধ করা হলো।`
    : `সমিতির নিয়ম অনুযায়ী প্রতি শেয়ারে ৫০ টাকা জরিমানা এড়াতে আগামী ${deadlineLabel}-এর মধ্যে কিস্তি জমা দেওয়ার জন্য বিনীত অনুরোধ করা হলো।`;

  const subject = includePrev
    ? `[Bondhon 2017] ${noticeTag} — সমন্বিত বকেয়া, জরিমানা ও ${periodLabel} কিস্তি`
    : `[Bondhon 2017] ${noticeTag} — ${periodLabel} মাসের বকেয়া কিস্তি`;

  const body = [
    `প্রিয় সদস্যবৃন্দ,`,
    ``,
    headline,
    arrearsLine,
    params.customNote?.trim() ? `\nবিশেষ বার্তা: ${params.customNote.trim()}` : '',
    ``,
    `সদস্য পোর্টালে লগইন করে আপনার বকেয়া, পূর্ববর্তী মাস ও জরিমানার পূর্ণাঙ্গ হিসাব দেখুন:`,
    `https://bondon2017.netlify.app/login`,
    ``,
    `ধন্যবাদান্তে,`,
    `কোষাধ্যক্ষ — Bondhon 2017`,
  ]
    .filter(Boolean)
    .join('\n');

  return { subject, body };
}

export function buildMailtoBccForUnpaid(params: {
  unpaidTargets: { member: Member }[];
  billingMonth: number;
  billingYear: number;
  milestone?: DueMilestoneInfo | null;
  includePreviousMonths?: boolean;
  customNote?: string;
}): string | null {
  const emails = Array.from(
    new Set(
      params.unpaidTargets
        .map((t) => (t.member.email || '').trim().toLowerCase())
        .filter((e) => e.includes('@'))
    )
  );
  if (emails.length === 0) return null;

  const { subject, body } = buildNoticeTextAndSubject(params);

  return `mailto:?bcc=${encodeURIComponent(emails.join(','))}&subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
}

export function buildGmailComposeBccUrl(params: {
  unpaidTargets: { member: Member }[];
  billingMonth: number;
  billingYear: number;
  milestone?: DueMilestoneInfo | null;
  includePreviousMonths?: boolean;
  customNote?: string;
}): string | null {
  const emails = Array.from(
    new Set(
      params.unpaidTargets
        .map((t) => (t.member.email || '').trim().toLowerCase())
        .filter((e) => e.includes('@'))
    )
  );
  if (emails.length === 0) return null;

  const { subject, body } = buildNoticeTextAndSubject(params);

  return `https://mail.google.com/mail/?view=cm&fs=1&bcc=${encodeURIComponent(
    emails.join(',')
  )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function buildWhatsAppDueReminderUrl(params: {
  target: UnpaidMemberReminderTarget | ConsolidatedMemberReminderTarget;
  milestone?: DueMilestoneInfo | null;
  customNote?: string;
}): string {
  const { target, milestone, customNote } = params;
  const copy =
    'allUnpaidMonths' in target
      ? buildConsolidatedDueReminderCopy({ target, milestone, customNote })
      : buildDueReminderCopy({
          memberName: target.member.full_name,
          memberCode: target.member.member_code,
          billingMonth: target.billingMonth,
          billingYear: target.billingYear,
          amountOutstanding: target.principalOutstanding,
          potentialFine: target.potentialFine,
          milestone,
          customNote,
        });

  const rawDigits = (target.member.phone || '').replace(/\D/g, '');
  const waDigits =
    rawDigits.startsWith('880') && rawDigits.length >= 13
      ? rawDigits
      : rawDigits.startsWith('01') && rawDigits.length === 11
      ? `88${rawDigits}`
      : rawDigits.length >= 10
      ? rawDigits
      : null;

  const text = encodeURIComponent(copy.emailText);
  return waDigits ? `https://wa.me/${waDigits}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function buildMemberGmailReminderUrl(params: {
  target: ConsolidatedMemberReminderTarget;
  milestone?: DueMilestoneInfo | null;
  customNote?: string;
}): string | null {
  const email = (params.target.member.email || '').trim().toLowerCase();
  if (!email.includes('@')) return null;

  const copy = buildConsolidatedDueReminderCopy(params);
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    email
  )}&su=${encodeURIComponent(copy.emailSubject)}&body=${encodeURIComponent(copy.emailText)}`;
}

export type GroupNoticeChannelFormat = 'universal' | 'whatsapp';

export function buildWhatsAppGroupShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

function formatGroupHeading(text: string, format: GroupNoticeChannelFormat): string {
  return format === 'whatsapp' ? `*${text}*` : text;
}

/**
 * Generates an organized Bangla announcement for the club's Messenger & WhatsApp groups
 * to remind members 3-4 times before the monthly 12th deadline (1st, 5th, 10th, 12th).
 */
export function buildGroupPre12thNoticeText(params: {
  billingMonth: number;
  billingYear: number;
  milestoneDay: DueReminderScheduleDay;
  targets: ConsolidatedMemberReminderTarget[];
  includeMemberList?: boolean;
  includePreviousMonths?: boolean;
  customNote?: string;
  channelFormat?: GroupNoticeChannelFormat;
}): string {
  const {
    billingMonth,
    billingYear,
    milestoneDay,
    targets,
    includeMemberList = true,
    includePreviousMonths = true,
    customNote,
    channelFormat = 'universal',
  } = params;

  const periodLabel = `${getMonthName(billingMonth)} ${billingYear}`;
  const { deadlineMonth } = getDueDeadline(billingMonth, billingYear);
  const deadlineLabel = `${MONTHLY_DEADLINE_DAY} ${getMonthName(deadlineMonth)}`;
  const milestone = getMilestonePresetByDay(milestoneDay);

  const stageTitleMap: Record<DueReminderScheduleDay, string> = {
    1: `১ম নোটিশ — ${periodLabel} মাসের সঞ্চয় জমা শুরু`,
    5: `২য় রিমাইন্ডার — ${periodLabel} মাসের সঞ্চয় জমা`,
    10: `৩য় জরুরি রিমাইন্ডার — শেষ সময় মাত্র ২ দিন বাকি`,
    12: `শেষ নোটিশ — আজ ${deadlineLabel} কিস্তির শেষ দিন!`,
  };

  const stageLeadMap: Record<DueReminderScheduleDay, string> = {
    1: `সম্মানিত সদস্যবৃন্দ, ${periodLabel} মাসের মাসিক সঞ্চয় সংগ্রহ শুরু হয়েছে। প্রতি মাসের নিয়ম অনুযায়ী আগামী ${deadlineLabel}-এর মধ্যে আপনার নির্ধারিত কিস্তি পরিশোধ করার অনুরোধ রইল।`,
    5: `সম্মানিত সদস্যবৃন্দ, ${periodLabel} মাসের কিস্তি জমার ২য় রিমাইন্ডার দেওয়া হলো। জরিমানা এড়াতে আগামী ${deadlineLabel}-এর মধ্যে আপনার কিস্তি পরিশোধ করুন।`,
    10: `জরুরি দৃষ্টি আকর্ষণ! ${periodLabel} মাসের কিস্তি পরিশোধের শেষ সময় আগামী ${deadlineLabel} (আর মাত্র ২ দিন বাকি)। যারা এখনো পরিশোধ করেননি, অনুগ্রহ করে দ্রুত জমা দিন।`,
    12: `আজ ${deadlineLabel} — ${periodLabel} মাসের মাসিক সঞ্চয় পরিশোধের শেষ দিন! আজকের মধ্যে জমা না দিলে সমিতির নিয়ম অনুযায়ী প্রতি শেয়ারে ৫০ টাকা জরিমানা যুক্ত হবে।`,
  };

  const grandTotal = targets.reduce((s, t) => s + t.grandTotalOutstanding, 0);
  const lines: string[] = [
    formatGroupHeading(`বন্ধুত্ব সমবায় সমিতি (Bondhon 2017)`, channelFormat),
    formatGroupHeading(`📢 ${stageTitleMap[milestoneDay]}`, channelFormat),
    ``,
    `আসসালামু আলাইকুম / শুভেচ্ছা,`,
    stageLeadMap[milestoneDay],
  ];

  if (includePreviousMonths) {
    lines.push(
      `বিঃদ্রঃ যাদের পূর্ববর্তী মাসের কিস্তি ও জরিমানা বকেয়া রয়েছে, অনুগ্রহ করে চলতি ${periodLabel} কিস্তির সাথে একসাথে পরিশোধ করুন।`
    );
  }

  lines.push(``);
  lines.push(
    `⏰ জরিমানা মুক্ত শেষ তারিখ: ${deadlineLabel} (${milestone.banglaLabel})`
  );

  if (targets.length === 0) {
    lines.push(`✅ আলহামদুলিল্লাহ! ${periodLabel} পর্যন্ত সকল সদস্যের কিস্তি পরিশোধিত রয়েছে।`);
  } else {
    lines.push(
      `📌 এখনো বকেয়া সদস্য: ${targets.length} জন (মোট বকেয়া: ${formatBDT(grandTotal)})`
    );

    if (includeMemberList) {
      lines.push(``);
      lines.push(formatGroupHeading(`বকেয়া সদস্যদের তালিকা:`, channelFormat));
      targets.forEach((t, idx) => {
        const installmentCount = t.unpaidInstallmentMonthCount;
        let breakdownNote = '';
        if (installmentCount === 0 && t.grandFineOutstanding > 0) {
          breakdownNote = ` [শুধু বিলম্ব জরিমানা ${formatBDT(t.grandFineOutstanding)} · কিস্তি পরিশোধিত]`;
        } else if (t.grandFineOutstanding > 0) {
          breakdownNote = ` [${installmentCount} মাস কিস্তি ${formatBDT(
            t.grandPrincipalOutstanding
          )} + জরিমানা ${formatBDT(t.grandFineOutstanding)}]`;
        } else if (installmentCount > 1) {
          breakdownNote = ` (${installmentCount} মাস কিস্তি)`;
        }
        lines.push(
          `${idx + 1}. ${t.member.full_name} (${t.member.member_code}) — ${formatBDT(
            t.grandTotalOutstanding
          )}${breakdownNote}`
        );
      });
    }
  }

  if (customNote?.trim()) {
    lines.push(``);
    lines.push(`📝 বিশেষ বার্তা: ${customNote.trim()}`);
  }

  lines.push(``);
  lines.push(`💳 পরিশোধ মাধ্যম: 01959948542 (bKash/Nagad/Rocket · খরচসহ) অথবা সোনালী ব্যাংক: 2102201027292`);
  lines.push(`পেমেন্টের পর বিস্তারিত হিসাব ও রসিদ দেখতে লগইন করুন:`);
  lines.push(`https://bondon2017.netlify.app/login`);
  lines.push(``);
  lines.push(`ধন্যবাদান্তে,`);
  lines.push(`কোষাধ্যক্ষ ও পরিচালনা পর্ষদ — Bondhon 2017`);

  return lines.join('\n');
}

/**
 * Generates an organized Bangla summary note for sharing in Messenger/WhatsApp groups after the 12th,
 * listing every active member's outstanding dues (principal + accrued জরিমানা + total).
 */
export function buildPost12thArrearsGroupNote(params: {
  billingMonth: number;
  billingYear: number;
  targets: ConsolidatedMemberReminderTarget[];
  detailMode?: 'compact' | 'detailed';
  customNote?: string;
  channelFormat?: GroupNoticeChannelFormat;
}): string {
  const {
    billingMonth,
    billingYear,
    targets,
    detailMode = 'detailed',
    customNote,
    channelFormat = 'universal',
  } = params;

  const periodLabel = `${getMonthName(billingMonth)} ${billingYear}`;
  const { deadlineMonth } = getDueDeadline(billingMonth, billingYear);
  const deadlineLabel = `${MONTHLY_DEADLINE_DAY} ${getMonthName(deadlineMonth)}`;

  const totalPrincipal = targets.reduce((s, t) => s + t.grandPrincipalOutstanding, 0);
  const totalFines = targets.reduce((s, t) => s + t.grandFineOutstanding, 0);
  const grandTotal = targets.reduce((s, t) => s + t.grandTotalOutstanding, 0);

  const lines: string[] = [
    formatGroupHeading(`বন্ধুত্ব সমবায় সমিতি (Bondhon 2017)`, channelFormat),
    formatGroupHeading(
      `📋 ${periodLabel} — ১২ তারিখ পরবর্তী বকেয়া ও জরিমানা তালিকা`,
      channelFormat
    ),
    ``,
  ];

  if (targets.length === 0) {
    lines.push(`✅ আলহামদুলিল্লাহ! ${periodLabel} পর্যন্ত কোনো সদস্যের কিস্তি বা জরিমানা বকেয়া নেই।`);
  } else {
    lines.push(
      `সম্মানিত সদস্যবৃন্দ, ${deadlineLabel} নির্ধারিত সময় অতিক্রম হওয়ায় নিয়ম অনুযায়ী অপরিশোধিত কিস্তির সাথে জরিমানাসহ (প্রতি শেয়ারে ৫০ টাকা) চূড়ান্ত বকেয়া তালিকা নিচে প্রকাশ করা হলো:`
    );
    lines.push(``);
    lines.push(
      `📊 সারসংক্ষেপ: মোট ${targets.length} জন · মূল কিস্তি ${formatBDT(
        totalPrincipal
      )} · জরিমানা ${formatBDT(totalFines)} · সর্বমোট বকেয়া ${formatBDT(grandTotal)}`
    );
    lines.push(``);
    lines.push(formatGroupHeading(`সদস্যভিত্তিক বকেয়া হিসাব:`, channelFormat));

    targets.forEach((t, idx) => {
      const installmentCount = t.unpaidInstallmentMonthCount;
      const principalMonthList = t.principalUnpaidMonths.map((m) => m.shortLabel).join(', ');
      const fineMonthList = t.allUnpaidMonths
        .filter((m) => m.fineOutstanding > 0)
        .map((m) => m.shortLabel)
        .join(', ');

      if (detailMode === 'detailed') {
        lines.push(
          `${idx + 1}. ${t.member.full_name} (${t.member.member_code}) — মোট ${formatBDT(
            t.grandTotalOutstanding
          )}`
        );
        if (installmentCount === 0 && t.grandFineOutstanding > 0) {
          lines.push(
            `   • মূল কিস্তি: সকল মাস পরিশোধিত | বিলম্ব জরিমানা বকেয়া: ${formatBDT(
              t.grandFineOutstanding
            )} (${fineMonthList})`
          );
        } else {
          const finePart =
            t.grandFineOutstanding > 0
              ? ` | আলাদা জরিমানা: ${formatBDT(t.grandFineOutstanding)}${
                  fineMonthList ? ` (${fineMonthList})` : ''
                }`
              : '';
          lines.push(
            `   • কিস্তি বকেয়া (${installmentCount} মাস: ${principalMonthList}): ${formatBDT(
              t.grandPrincipalOutstanding
            )}${finePart}`
          );
        }
      } else {
        if (installmentCount === 0 && t.grandFineOutstanding > 0) {
          lines.push(
            `${idx + 1}. ${t.member.full_name} (${t.member.member_code}) — ${formatBDT(
              t.grandTotalOutstanding
            )} [শুধু জরিমানা বকেয়া]`
          );
        } else {
          const fineTag =
            t.grandFineOutstanding > 0
              ? ` + জরিমানা ${formatBDT(t.grandFineOutstanding)}`
              : '';
          lines.push(
            `${idx + 1}. ${t.member.full_name} (${t.member.member_code}) — ${formatBDT(
              t.grandTotalOutstanding
            )} [${installmentCount} মাস কিস্তি${fineTag}]`
          );
        }
      }
    });

    lines.push(``);
    lines.push(
      formatGroupHeading(`💰 সর্বমোট ক্লাব বকেয়া: ${formatBDT(grandTotal)}`, channelFormat)
    );
  }

  if (customNote?.trim()) {
    lines.push(``);
    lines.push(`📝 বিশেষ নির্দেশনা: ${customNote.trim()}`);
  }

  lines.push(``);
  lines.push(`💳 পরিশোধ মাধ্যম: 01959948542 (bKash/Nagad/Rocket · খরচসহ) অথবা সোনালী ব্যাংক: 2102201027292`);
  lines.push(`অনুগ্রহ করে দ্রুত বকেয়া পরিশোধ করুন এবং আপনার হিসাব যাচাই করুন:`);
  lines.push(`https://bondon2017.netlify.app/login`);
  lines.push(``);
  lines.push(`ধন্যবাদান্তে,`);
  lines.push(`কোষাধ্যক্ষ ও পরিচালনা পর্ষদ — Bondhon 2017`);

  return lines.join('\n');
}

