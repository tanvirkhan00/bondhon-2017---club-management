import { Member, MonthlyDue } from '../types';
import { getDhakaTodayParts } from './birthdayUtils';
import {
  calculateDueBreakdown,
  FINE_PER_SHARE,
  getBillingPeriodFromPaymentDate,
  getDueDeadline,
  MONTHLY_DEADLINE_DAY,
  parseLocalDate,
} from './fineCalculator';
import { formatBDT, getMonthName } from './formatters';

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
  if (existing.status === 'paid' || bd.principalOutstanding <= 0) {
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
    status: bd.principalPaid > 0 ? 'partial' : 'unpaid',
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

export function getMilestonePresetByDay(
  day: DueReminderScheduleDay
): DueMilestoneInfo {
  return getActiveDueMilestone(day) as DueMilestoneInfo;
}

export function buildNoticeTextAndSubject(params: {
  billingMonth: number;
  billingYear: number;
  milestone?: DueMilestoneInfo | null;
  customNote?: string;
}): { subject: string; body: string } {
  const periodLabel = `${getMonthName(params.billingMonth)} ${params.billingYear}`;
  const { deadlineMonth } = getDueDeadline(params.billingMonth, params.billingYear);
  const deadlineLabel = `${MONTHLY_DEADLINE_DAY} ${getMonthName(deadlineMonth)}`;
  const noticeTag = params.milestone ? params.milestone.banglaLabel : 'মাসিক সঞ্চয় রিমাইন্ডার';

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

  const subject = `[Bondhon 2017] ${noticeTag} — ${periodLabel} মাসের বকেয়া কিস্তি`;
  const body = [
    `প্রিয় সদস্যবৃন্দ,`,
    ``,
    headline,
    `সমিতির নিয়ম অনুযায়ী প্রতি শেয়ারে ৫০ টাকা জরিমানা এড়াতে আগামী ${deadlineLabel}-এর মধ্যে কিস্তি জমা দেওয়ার জন্য বিনীত অনুরোধ করা হলো।`,
    params.customNote?.trim() ? `\nবিশেষ বার্তা: ${params.customNote.trim()}` : '',
    ``,
    `সদস্য পোর্টালে লগইন করে আপনার বকেয়া ও হিসাব দেখুন:`,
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
  unpaidTargets: UnpaidMemberReminderTarget[];
  billingMonth: number;
  billingYear: number;
  milestone?: DueMilestoneInfo | null;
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
  unpaidTargets: UnpaidMemberReminderTarget[];
  billingMonth: number;
  billingYear: number;
  milestone?: DueMilestoneInfo | null;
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
  target: UnpaidMemberReminderTarget;
  milestone?: DueMilestoneInfo | null;
  customNote?: string;
}): string {
  const { target, milestone, customNote } = params;
  const copy = buildDueReminderCopy({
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
