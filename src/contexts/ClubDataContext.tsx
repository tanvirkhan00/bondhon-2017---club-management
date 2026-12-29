import React, { createContext, useContext, useEffect, useState, useMemo, useCallback, useRef } from 'react';
import {
  Member,
  PublicMember,
  AuthenticatedMemberDirectoryItem,
  BirthdayHighlight,
  MonthlyDue,
  ClubStats,
  MonthSummary,
  MemberFinancialSummary,
  DueStatus,
  ClubNotification,
  NotificationEventType,
  NotificationAudience,
  ClubAnnouncement,
  AnnouncementCategory,
  BankDeposit,
  BankEntryType,
  ClubExpense,
  ExpenseCategory,
  ExpensePaymentSource,
  TopFineContributor,
  TopPaymentContributor,
  PublicClubHighlights,
  ClubProject,
  ProjectCategory,
  ProjectExpenseItem,
  ProjectStatus,
  ShareCohortMember,
  DatedPoolEvent,
  AuditLogAction,
  AuditLogEntry,
  MemberFeeEntry,
  MemberFeeType,
} from '../types';
import { getSupabaseClient, isSupabaseConfigured } from '../services/supabase/client';
import {
  INITIAL_MEMBERS,
  INITIAL_PUBLIC_MEMBERS,
  INITIAL_MONTHLY_DUES,
} from '../lib/mockData';
import { useAuth } from './AuthContext';
import { MONTH_NAMES, SHORT_MONTH_NAMES, formatBDT, getMonthName } from '../utils/formatters';
import {
  buildClubShareCohorts,
  buildDatedPoolEvents,
  buildMemberCompleteLedger,
  calculateDueBreakdown,
  computeMemberFinancialSummary,
  getBillingPeriodFromPaymentDate,
  MonthlyDueWithMeta,
} from '../utils/fineCalculator';
import {
  BLOOD_GROUPS,
  extractMonthDayFromDob,
  formatBirthdayMonthDay,
  getDhakaTodayParts,
  getUpcomingBirthdayHighlightsFromList,
} from '../utils/birthdayUtils';
import {
  buildConsolidatedDueReminderCopy,
  DueReminderScheduleDay,
  getConsolidatedUnpaidMembers,
  getCurrentDhakaCollectionTarget,
  getMilestonePresetByDay,
  isMemberUnpaidForPeriod,
} from '../utils/dueReminderUtils';
import { normalizeFacebookInput } from '../utils/socialUtils';
import { sanitizeProofImageUrl } from '../utils/proofImageUtils';
import {
  aggregateClubProjects,
  normalizeProjectExpenses,
} from '../utils/projectAccounting';

interface LogActivityParams {
  actorUserId?: string | null;
  memberId?: string | null;
  targetMemberId?: string | null;
  announcementId?: string | null;
  memberCode?: string | null;
  memberName: string;
  audience?: NotificationAudience;
  eventType: NotificationEventType;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
  dedupKey?: string | null;
}

interface ClubDataContextType {
  publicMembers: PublicMember[];
  memberDirectory: AuthenticatedMemberDirectoryItem[];
  upcomingBirthdayHighlights: BirthdayHighlight[];
  members: Member[];
  myMemberRecord: Member | null;
  myDues: MonthlyDueWithMeta[];
  myFinancialSummary: MemberFinancialSummary;
  monthlyDues: MonthlyDue[];
  notifications: ClubNotification[];
  adminNotifications: ClubNotification[];
  announcements: ClubAnnouncement[];
  unreadNotificationCount: number;
  adminUnreadNotificationCount: number;
  bankDeposits: BankDeposit[];
  clubExpenses: ClubExpense[];
  clubProjects: ClubProject[];
  memberFees: MemberFeeEntry[];
  totalClubPrincipalCollected: number;
  totalClubFineCollected: number;
  totalAdmissionFees: number;
  totalClubCollected: number;
  totalBankDeposited: number;
  totalBankInterest: number;
  totalBankCharges: number;
  totalBankWithdrawals: number;
  totalClubExpenses: number;
  totalCashExpenses: number;
  totalBankExpenses: number;
  totalProjectPurchaseCost: number;
  totalProjectExtraExpenses: number;
  totalProjectInvested: number;
  activeProjectsCapital: number;
  totalProjectRevenue: number;
  realizedProjectNetPL: number;
  totalProjectCashImpact: number;
  netClubAvailableBalance: number;
  currentBankBalance: number;
  cashInHandBalance: number;
  pendingBankDeposit: number;
  bankDepositProgress: number;
  publicClubHighlights: PublicClubHighlights;
  isLiveSupabaseSynced: boolean;
  isLoading: boolean;
  error: string | null;
  selectedYear: number;
  selectedMonth: number; // 1 - 12
  defaultDueAmount: number;
  clubMonthlyTarget: number;
  stats: ClubStats;
  monthSummaries: MonthSummary[];
  setSelectedYear: (year: number) => void;
  setSelectedMonth: (month: number) => void;
  setDefaultDueAmount: (amount: number) => void;
  refreshData: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  auditLogs: AuditLogEntry[];
  refreshAuditLogs: () => Promise<void>;

  // Member self-service helpers
  linkMyMemberAccount: (memberCode: string) => Promise<{ success: boolean; error?: string }>;
  updateMyContactPhone: (phone: string) => Promise<{ success: boolean; error?: string }>;
  updateMyMemberProfile: (params: {
    phone?: string;
    date_of_birth?: string | null;
    blood_group?: string | null;
    facebook_url?: string | null;
  }) => Promise<{ success: boolean; error?: string }>;
  logMemberActivity: (params: LogActivityParams) => Promise<void>;

  // Notification & Announcement actions
  markNotificationAsRead: (id: string) => Promise<void>;
  markAllNotificationsAsRead: (scope?: 'admin' | 'member') => Promise<void>;
  clearNotifications: () => Promise<void>;
  publishAnnouncement: (params: {
    title: string;
    body: string;
    category?: AnnouncementCategory;
  }) => Promise<{ success: boolean; error?: string }>;
  deleteAnnouncement: (id: string) => Promise<{ success: boolean; error?: string }>;
  sendUnpaidDueReminders: (params: {
    month: number;
    year: number;
    memberIds?: string[];
    milestoneDay?: DueReminderScheduleDay | null;
    includePreviousMonths?: boolean;
    customNote?: string;
  }) => Promise<{
    success: boolean;
    unpaidCount: number;
    notifiedCount: number;
    error?: string;
  }>;

  // Admin member operations
  addMember: (memberData: Omit<Member, 'id' | 'created_at' | 'updated_at'>) => Promise<{ success: boolean; error?: string }>;
  updateMember: (id: string, updates: Partial<Member>) => Promise<{ success: boolean; error?: string }>;
  toggleMemberStatus: (id: string) => Promise<{ success: boolean; error?: string }>;
  deleteMember: (id: string) => Promise<{ success: boolean; error?: string }>;

  // Admin payment operations
  generateMonthlyDues: (month: number, year: number) => Promise<{ success: boolean; createdCount?: number; existingCount?: number; error?: string }>;
  markAsPaid: (
    dueId: string,
    amountPaid?: number,
    paidAt?: string,
    fineOptions?: { fineDue?: number; finePaid?: number; fineWaived?: boolean }
  ) => Promise<{ success: boolean; due?: MonthlyDue; error?: string }>;
  recordNewPayment: (params: {
    memberId: string;
    month: number;
    year: number;
    amountPaid: number;
    amountDue?: number;
    fineDue?: number;
    finePaid?: number;
    fineWaived?: boolean;
    paidAt?: string;
    paymentMethod?: string;
    notes?: string;
    proofImageUrl?: string | null;
  }) => Promise<{ success: boolean; due?: MonthlyDue; error?: string }>;
  updateDueRecord: (
    dueId: string,
    updates: {
      member_id?: string;
      month?: number;
      year?: number;
      amount_paid: number;
      amount_due?: number;
      paid_at?: string | null;
      fine_due?: number;
      fine_paid?: number;
      fine_paid_at?: string | null;
      fine_waived?: boolean;
      payment_method?: string | null;
      notes?: string | null;
      proof_image_url?: string | null;
    }
  ) => Promise<{ success: boolean; error?: string }>;
  recordFinePayment: (params: {
    memberId: string;
    month: number;
    year: number;
    fineDue: number;
    finePaid: number;
    clearPrincipal?: boolean;
    principalPaid?: number;
    waiveFine?: boolean;
    paidAt?: string;
    paymentMethod?: string;
    notes?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  waiveMemberFine: (
    dueId: string,
    fallback?: { memberId: string; month: number; year: number }
  ) => Promise<{ success: boolean; error?: string }>;
  deleteDueRecord: (dueId: string) => Promise<{ success: boolean; error?: string }>;

  // Admin bank ledger operations (Sonali Bank PLC: deposits, interest, charges, withdrawals)
  addBankDeposit: (params: {
    amount: number;
    deposited_at: string;
    entry_type?: BankEntryType;
    reference_no?: string;
    notes?: string;
    proof_image_url?: string | null;
  }) => Promise<{ success: boolean; error?: string }>;
  updateBankDeposit: (
    id: string,
    updates: {
      amount: number;
      deposited_at: string;
      entry_type?: BankEntryType;
      reference_no?: string | null;
      notes?: string | null;
      proof_image_url?: string | null;
    }
  ) => Promise<{ success: boolean; error?: string }>;
  deleteBankDeposit: (id: string) => Promise<{ success: boolean; error?: string }>;

  // Admin club expenses & fee deductions
  addClubExpense: (params: {
    title: string;
    category: ExpenseCategory;
    amount: number;
    expense_date: string;
    payment_source: ExpensePaymentSource;
    reference_no?: string;
    notes?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  updateClubExpense: (
    id: string,
    updates: {
      title: string;
      category: ExpenseCategory;
      amount: number;
      expense_date: string;
      payment_source: ExpensePaymentSource;
      reference_no?: string | null;
      notes?: string | null;
    }
  ) => Promise<{ success: boolean; error?: string }>;
  deleteClubExpense: (id: string) => Promise<{ success: boolean; error?: string }>;

  // Admin club investment projects (assets, project expenses & profit/loss)
  addClubProject: (params: {
    name: string;
    category: ProjectCategory;
    description: string;
    image_url?: string | null;
    purchase_date: string;
    purchase_price: number;
    quantity_label?: string | null;
    funding_source: ExpensePaymentSource;
    return_destination?: ExpensePaymentSource | null;
    project_expenses?: ProjectExpenseItem[];
    status?: ProjectStatus;
    sale_date?: string | null;
    sale_amount?: number;
    notes?: string | null;
  }) => Promise<{ success: boolean; project?: ClubProject; error?: string }>;
  updateClubProject: (
    id: string,
    updates: {
      name: string;
      category: ProjectCategory;
      description: string;
      image_url?: string | null;
      purchase_date: string;
      purchase_price: number;
      quantity_label?: string | null;
      funding_source: ExpensePaymentSource;
      return_destination?: ExpensePaymentSource | null;
      project_expenses: ProjectExpenseItem[];
      status: ProjectStatus;
      sale_date?: string | null;
      sale_amount: number;
      notes?: string | null;
    }
  ) => Promise<{ success: boolean; error?: string }>;
  deleteClubProject: (id: string) => Promise<{ success: boolean; error?: string }>;

  // Admin member admission & share-increase fees (৳250 equal-split profit)
  addMemberFee: (params: {
    member_id?: string | null;
    member_code?: string | null;
    member_name?: string | null;
    fee_type: MemberFeeType;
    shares_added: number;
    amount: number;
    fee_date: string;
    payment_destination: ExpensePaymentSource;
    notes?: string | null;
  }) => Promise<{ success: boolean; fee?: MemberFeeEntry; error?: string }>;
  deleteMemberFee: (id: string) => Promise<{ success: boolean; error?: string }>;

  resetDemoData: () => void;
}

const ClubDataContext = createContext<ClubDataContextType | undefined>(undefined);

const MEMBERS_STORAGE_KEY = 'bondhon_local_members_v5';
const DUES_STORAGE_KEY = 'bondhon_local_dues_v5';
const NOTIFICATIONS_STORAGE_KEY = 'bondhon_local_notifications_v2';
const ANNOUNCEMENTS_STORAGE_KEY = 'bondhon_local_announcements_v1';
const NOTIF_READS_STORAGE_KEY = 'bondhon_local_notif_reads_v1';
const BANK_DEPOSITS_STORAGE_KEY = 'bondhon_local_bank_deposits_v1';
const BANK_LOCAL_EXTRAS_KEY = 'bondhon_local_bank_extras_v1';
const CLUB_EXPENSES_STORAGE_KEY = 'bondhon_local_club_expenses_v1';
const CLUB_PROJECTS_STORAGE_KEY = 'bondhon_local_club_projects_v1';
const PUBLIC_HIGHLIGHTS_CACHE_KEY = 'bondhon_public_highlights_v1';
const PROOF_LINKS_STORAGE_KEY = 'bondhon_proof_links_v1';
const AUDIT_LOGS_STORAGE_KEY = 'bondhon_local_audit_logs_v1';
const MEMBER_FEES_STORAGE_KEY = 'bondhon_local_member_fees_v1';

const readProofLinksMap = (): Record<string, string> => {
  try {
    const raw = localStorage.getItem(PROOF_LINKS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
};

const writeProofLinkInStorage = (key: string, url: string | null) => {
  const next = readProofLinksMap();
  if (url) {
    next[key] = url;
  } else {
    delete next[key];
  }
  try {
    localStorage.setItem(PROOF_LINKS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore quota errors */
  }
  return next;
};

const buildReceiptNumber = (memberCode: string, month: number, year: number, suffix?: string) => {
  const cleanCode = (memberCode || 'BND').replace(/[^A-Z0-9]/gi, '').replace(/^BND/i, '');
  const period = `${year}${String(month).padStart(2, '0')}`;
  const tail = (suffix || Math.random().toString(36).slice(2, 6)).slice(-4).toUpperCase();
  return `BND-RCT-${period}-${cleanCode || '000'}-${tail}`;
};

const DEFAULT_PUBLIC_HIGHLIGHTS: PublicClubHighlights = {
  totalPrincipalCollected: 0,
  totalFineCollected: 0,
  totalCollected: 0,
  totalAdmissionFees: 0,
  totalCashAdmissionFees: 0,
  totalBankAdmissionFees: 0,
  totalBankDeposited: 0,
  totalBankInterest: 0,
  totalBankCharges: 0,
  totalBankWithdrawals: 0,
  totalClubExpenses: 0,
  totalCashExpenses: 0,
  totalBankExpenses: 0,
  totalProjectPurchaseCost: 0,
  totalProjectExtraExpenses: 0,
  totalProjectInvested: 0,
  activeProjectsCapital: 0,
  totalProjectRevenue: 0,
  realizedProjectNetPL: 0,
  totalProjectCashImpact: 0,
  netClubAvailableBalance: 0,
  currentBankBalance: 0,
  cashInHandBalance: 0,
  topFineContributors: [],
  topPaymentContributors: [],
};

export const ClubDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAdmin, canAccessAdmin, user, profile } = useAuth();

  const defaultPeriod = getBillingPeriodFromPaymentDate(new Date());
  const [selectedYear, setSelectedYear] = useState<number>(defaultPeriod.billingYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(defaultPeriod.billingMonth);
  const [defaultDueAmount, setDefaultDueAmount] = useState<number>(() => {
    const saved = localStorage.getItem('bondhon_default_due_amount');
    return saved ? Number(saved) : 500;
  });

  const [members, setMembers] = useState<Member[]>(() => {
    const saved = localStorage.getItem(MEMBERS_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch { /* ignore */ }
    }
    return INITIAL_MEMBERS;
  });

  const [monthlyDues, setMonthlyDues] = useState<MonthlyDue[]>(() => {
    const saved = localStorage.getItem(DUES_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      } catch { /* ignore */ }
    }
    return INITIAL_MONTHLY_DUES;
  });

  const [publicMembers, setPublicMembers] = useState<PublicMember[]>(() => {
    return INITIAL_PUBLIC_MEMBERS;
  });

  const [rpcDirectory, setRpcDirectory] = useState<AuthenticatedMemberDirectoryItem[] | null>(null);
  const [rpcBirthdayHighlights, setRpcBirthdayHighlights] = useState<BirthdayHighlight[] | null>(null);

  const [notifications, setNotifications] = useState<ClubNotification[]>(() => {
    const saved = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch { /* ignore */ }
    }
    return [];
  });

  const [announcements, setAnnouncements] = useState<ClubAnnouncement[]>(() => {
    const saved = localStorage.getItem(ANNOUNCEMENTS_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch { /* ignore */ }
    }
    return [];
  });

  const [readNotifIds, setReadNotifIds] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem(NOTIF_READS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return new Set(parsed);
      }
    } catch { /* ignore */ }
    return new Set();
  });

  const [bankDeposits, setBankDeposits] = useState<BankDeposit[]>(() => {
    const saved = localStorage.getItem(BANK_DEPOSITS_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch { /* ignore */ }
    }
    return [];
  });

  const [clubExpenses, setClubExpenses] = useState<ClubExpense[]>(() => {
    const saved = localStorage.getItem(CLUB_EXPENSES_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch { /* ignore */ }
    }
    return [];
  });

  const [clubProjects, setClubProjects] = useState<ClubProject[]>(() => {
    const saved = localStorage.getItem(CLUB_PROJECTS_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((row) => ({
            ...(row as ClubProject),
            purchase_price: Number((row as ClubProject).purchase_price || 0),
            sale_amount: Number((row as ClubProject).sale_amount || 0),
            project_expenses: normalizeProjectExpenses((row as ClubProject).project_expenses),
          }));
        }
      } catch { /* ignore */ }
    }
    return [];
  });

  const [memberFees, setMemberFees] = useState<MemberFeeEntry[]>(() => {
    const saved = localStorage.getItem(MEMBER_FEES_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((row) => ({
            ...(row as MemberFeeEntry),
            amount: Number((row as MemberFeeEntry).amount || 0),
            shares_added: Math.max(1, Number((row as MemberFeeEntry).shares_added || 1)),
          }));
        }
      } catch { /* ignore */ }
    }
    return [];
  });
  const [supabaseMemberFeesAvailable, setSupabaseMemberFeesAvailable] = useState<boolean>(false);

  const [proofLinksMap, setProofLinksMap] = useState<Record<string, string>>(() =>
    readProofLinksMap()
  );

  const [rpcPublicHighlights, setRpcPublicHighlights] = useState<PublicClubHighlights | null>(() => {
    const saved = localStorage.getItem(PUBLIC_HIGHLIGHTS_CACHE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          const totalCol = Number(parsed.totalCollected || 0);
          const totalAdm = Number(parsed.totalAdmissionFees || 0);
          const totalCashAdm = Number(parsed.totalCashAdmissionFees || 0);
          const totalBankAdm = Number(parsed.totalBankAdmissionFees || 0);
          const totalDep = Number(parsed.totalBankDeposited || 0);
          const totalInt = Number(parsed.totalBankInterest || 0);
          const totalChg = Number(parsed.totalBankCharges || 0);
          const totalWd = Number(parsed.totalBankWithdrawals || 0);
          const totalExp = Number(parsed.totalClubExpenses || 0);
          const totalBankExp = Number(parsed.totalBankExpenses || 0);
          const projInvested = Number(parsed.totalProjectInvested || 0);
          const projRevenue = Number(parsed.totalProjectRevenue || 0);
          const netAvail =
            parsed.netClubAvailableBalance !== undefined
              ? Number(parsed.netClubAvailableBalance)
              : totalCol + totalAdm + totalInt - totalChg - totalExp - projInvested + projRevenue;
          const curBank =
            parsed.currentBankBalance !== undefined
              ? Number(parsed.currentBankBalance)
              : totalDep + totalBankAdm + totalInt - totalChg - totalWd - totalBankExp;
          return {
            ...(parsed as PublicClubHighlights),
            totalAdmissionFees: totalAdm,
            totalCashAdmissionFees: totalCashAdm,
            totalBankAdmissionFees: totalBankAdm,
            totalActiveMembers:
              parsed.totalActiveMembers !== undefined ? Number(parsed.totalActiveMembers) : undefined,
            totalBankInterest: totalInt,
            totalBankCharges: totalChg,
            totalBankWithdrawals: totalWd,
            totalClubExpenses: totalExp,
            totalCashExpenses: Number(parsed.totalCashExpenses || 0),
            totalBankExpenses: totalBankExp,
            totalProjectPurchaseCost: Number(parsed.totalProjectPurchaseCost || 0),
            totalProjectExtraExpenses: Number(parsed.totalProjectExtraExpenses || 0),
            totalProjectInvested: projInvested,
            activeProjectsCapital: Number(parsed.activeProjectsCapital || 0),
            totalProjectRevenue: projRevenue,
            realizedProjectNetPL: Number(parsed.realizedProjectNetPL || 0),
            totalProjectCashImpact:
              parsed.totalProjectCashImpact !== undefined
                ? Number(parsed.totalProjectCashImpact)
                : projRevenue - projInvested,
            netClubAvailableBalance: netAvail,
            currentBankBalance: curBank,
            cashInHandBalance:
              parsed.cashInHandBalance !== undefined
                ? Number(parsed.cashInHandBalance)
                : netAvail - curBank,
            topPaymentContributors: Array.isArray(parsed.topPaymentContributors)
              ? (parsed.topPaymentContributors as TopPaymentContributor[])
              : [],
          };
        }
      } catch { /* ignore */ }
    }
    return null;
  });

  // Tracks whether Supabase actually has seeded rows in `members`
  const [supabaseSyncedMembers, setSupabaseSyncedMembers] = useState<boolean>(false);
  const [supabaseNotificationsAvailable, setSupabaseNotificationsAvailable] = useState<boolean>(false);
  const [supabaseAnnouncementsAvailable, setSupabaseAnnouncementsAvailable] = useState<boolean>(false);
  const [supabaseBankAvailable, setSupabaseBankAvailable] = useState<boolean>(false);
  const [supabaseExpensesAvailable, setSupabaseExpensesAvailable] = useState<boolean>(false);
  const [supabaseProjectsAvailable, setSupabaseProjectsAvailable] = useState<boolean>(false);
  const [supabaseAuditLogsAvailable, setSupabaseAuditLogsAvailable] = useState<boolean>(false);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() => {
    try {
      const saved = localStorage.getItem(AUDIT_LOGS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed as AuditLogEntry[];
      }
    } catch { /* ignore */ }
    return [];
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const syncedBirthdayKeysRef = useRef<Set<string>>(new Set());

  const isConfigured = isSupabaseConfigured();

  const readStorageKey = `${NOTIF_READS_STORAGE_KEY}_${user?.id || 'guest'}`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(readStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setReadNotifIds(new Set(parsed));
          return;
        }
      }
    } catch { /* ignore */ }
    setReadNotifIds(new Set());
  }, [readStorageKey]);

  const persistReadIds = useCallback(
    (nextSet: Set<string>) => {
      try {
        localStorage.setItem(readStorageKey, JSON.stringify(Array.from(nextSet)));
      } catch { /* ignore */ }
    },
    [readStorageKey]
  );

  // Always keep local backup synced when not using live populated Supabase tables
  useEffect(() => {
    if (!supabaseSyncedMembers) {
      localStorage.setItem(MEMBERS_STORAGE_KEY, JSON.stringify(members));
    }
  }, [members, supabaseSyncedMembers]);

  useEffect(() => {
    if (!supabaseSyncedMembers) {
      localStorage.setItem(DUES_STORAGE_KEY, JSON.stringify(monthlyDues));
    }
  }, [monthlyDues, supabaseSyncedMembers]);

  useEffect(() => {
    if (!supabaseNotificationsAvailable) {
      localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(notifications));
    }
  }, [notifications, supabaseNotificationsAvailable]);

  useEffect(() => {
    if (!supabaseAnnouncementsAvailable) {
      localStorage.setItem(ANNOUNCEMENTS_STORAGE_KEY, JSON.stringify(announcements));
    }
  }, [announcements, supabaseAnnouncementsAvailable]);

  useEffect(() => {
    if (!supabaseBankAvailable) {
      localStorage.setItem(BANK_DEPOSITS_STORAGE_KEY, JSON.stringify(bankDeposits));
    }
  }, [bankDeposits, supabaseBankAvailable]);

  useEffect(() => {
    if (!supabaseExpensesAvailable) {
      localStorage.setItem(CLUB_EXPENSES_STORAGE_KEY, JSON.stringify(clubExpenses));
    }
  }, [clubExpenses, supabaseExpensesAvailable]);

  useEffect(() => {
    if (!supabaseProjectsAvailable) {
      localStorage.setItem(CLUB_PROJECTS_STORAGE_KEY, JSON.stringify(clubProjects));
    }
  }, [clubProjects, supabaseProjectsAvailable]);

  useEffect(() => {
    if (!supabaseMemberFeesAvailable) {
      localStorage.setItem(MEMBER_FEES_STORAGE_KEY, JSON.stringify(memberFees));
    }
  }, [memberFees, supabaseMemberFeesAvailable]);

  useEffect(() => {
    localStorage.setItem('bondhon_default_due_amount', String(defaultDueAmount));
  }, [defaultDueAmount]);

  // Keep publicMembers derived from active members cleanly WITHOUT father_name or shares_count
  useEffect(() => {
    if (!supabaseSyncedMembers) {
      const activePubs: PublicMember[] = members
        .filter(m => m.status === 'active')
        .map(m => ({
          id: m.id,
          member_code: m.member_code,
          full_name: m.full_name,
          profile_image_url: m.profile_image_url,
          designation: m.designation,
          blood_group: m.blood_group || null,
          facebook_url: m.facebook_url || null,
          status: 'active',
        }));
      setPublicMembers(activePubs);
    }
  }, [members, supabaseSyncedMembers]);

  const refreshNotifications = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client || !user) return;

    try {
      const [{ data: notifData, error: notifErr }, { data: readsData }] = await Promise.all([
        client
          .from('notifications')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(80),
        client
          .from('notification_reads')
          .select('notification_id')
          .eq('user_id', user.id),
      ]);

      if (!notifErr && Array.isArray(notifData)) {
        setSupabaseNotificationsAvailable(true);
        setNotifications(notifData as ClubNotification[]);
      }

      if (Array.isArray(readsData)) {
        const dbReads = new Set<string>(
          readsData.map((r: { notification_id: string }) => r.notification_id)
        );
        setReadNotifIds((prev) => {
          const merged = new Set([...prev, ...dbReads]);
          persistReadIds(merged);
          return merged;
        });
      }

      const { data: annData, error: annErr } = await client
        .from('announcements')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40);

      if (!annErr && Array.isArray(annData)) {
        setSupabaseAnnouncementsAvailable(true);
        setAnnouncements(annData as ClubAnnouncement[]);
      }
    } catch {
      // keep local fallback
    }
  }, [user, persistReadIds]);

  // Load from Supabase (handles Public, Authenticated Member RLS, and Full Admin access)
  const loadSupabaseData = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // 1. Fetch public directory view (strictly stripped of father_name, shares/fees, DOB, phone)
      let { data: pubData, error: pubErr } = await client
        .from('public_members')
        .select('id, member_code, full_name, profile_image_url, designation, blood_group, facebook_url, status')
        .order('member_code', { ascending: true });

      // Fallback cleanly if remote public_members view hasn't been updated with blood_group/facebook_url yet
      if (pubErr) {
        const compatPub = await client
          .from('public_members')
          .select('id, member_code, full_name, profile_image_url, designation, blood_group, status')
          .order('member_code', { ascending: true });
        pubData = compatPub.data as typeof pubData;
        pubErr = compatPub.error;

        if (pubErr) {
          const legacyPub = await client
            .from('public_members')
            .select('id, member_code, full_name, profile_image_url, designation, status')
            .order('member_code', { ascending: true });
          pubData = legacyPub.data as typeof pubData;
          pubErr = legacyPub.error;
        }
      }

      const resolvedPubs: PublicMember[] =
        !pubErr && Array.isArray(pubData) && pubData.length > 0
          ? (pubData as PublicMember[]).map((pm) => ({
              id: pm.id,
              member_code: pm.member_code,
              full_name: pm.full_name,
              profile_image_url: pm.profile_image_url || null,
              designation: pm.designation || 'Member',
              blood_group: pm.blood_group || null,
              facebook_url: pm.facebook_url || null,
              status: 'active',
            }))
          : INITIAL_PUBLIC_MEMBERS;

      if (!pubErr && Array.isArray(pubData) && pubData.length > 0) {
        setPublicMembers(resolvedPubs);
      }

      // 1B. Fetch upcoming birthday highlights (0..7 days in Asia/Dhaka, zero birth year)
      try {
        const { data: bdayData, error: bdayErr } = await client.rpc(
          'get_upcoming_birthday_highlights',
          { p_days_ahead: 7 }
        );
        if (!bdayErr && Array.isArray(bdayData)) {
          setRpcBirthdayHighlights(bdayData as BirthdayHighlight[]);
        }
      } catch {
        // RPC may not be migrated yet; client fallback handles it safely
      }

      // 1C. If authenticated, fetch safe Club Member Directory (blood_group + birth month/day ONLY)
      if (user) {
        try {
          const { data: dirData, error: dirErr } = await client.rpc(
            'get_authenticated_member_directory'
          );
          if (!dirErr && Array.isArray(dirData) && dirData.length > 0) {
            setRpcDirectory(dirData as AuthenticatedMemberDirectoryItem[]);
          }
        } catch {
          // RPC not deployed yet
        }
      } else {
        setRpcDirectory(null);
      }

      // 2. Fetch full members table (Admin gets all rows; Member gets ONLY their own row via RLS)
      const { data: membersData, error: membersErr } = await client
        .from('members')
        .select('*')
        .order('member_code', { ascending: true });

      if (!membersErr && Array.isArray(membersData) && membersData.length > 0) {
        if (membersData.length > 1 || canAccessAdmin) {
          setMembers(membersData as Member[]);
        } else {
          // Non-admin member: store ONLY their own full DB row (never backfill peer private data!)
          setMembers([membersData[0] as Member]);
        }
        setSupabaseSyncedMembers(true);

        // 3. Fetch monthly dues from Supabase (RLS restricts member to own dues only)
        const { data: duesData, error: duesErr } = await client
          .from('monthly_dues')
          .select('*')
          .order('year', { ascending: false })
          .order('month', { ascending: false });

        if (!duesErr && Array.isArray(duesData)) {
          setMonthlyDues(duesData as MonthlyDue[]);
        }
      } else {
        setSupabaseSyncedMembers(false);
      }

      // 4. Fetch aggregated public club highlights (safe RPC accessible to anon & authenticated)
      try {
        const { data: pubStats, error: pubStatsErr } = await client.rpc('get_public_club_highlights');
        if (!pubStatsErr && pubStats && typeof pubStats === 'object') {
          const raw = pubStats as Record<string, unknown>;
          const totalCollectedVal = Number(raw.totalCollected || 0);
          const totalAdmissionFeesVal = Number(raw.totalAdmissionFees || 0);
          const totalCashAdmissionFeesVal = Number(raw.totalCashAdmissionFees || 0);
          const totalBankAdmissionFeesVal = Number(raw.totalBankAdmissionFees || 0);
          const totalDepositedVal = Number(raw.totalBankDeposited || 0);
          const totalInterestVal = Number(raw.totalBankInterest || 0);
          const totalChargesVal = Number(raw.totalBankCharges || 0);
          const totalWithdrawalsVal = Number(raw.totalBankWithdrawals || 0);
          const totalExpensesVal = Number(raw.totalClubExpenses || 0);
          const totalCashExpensesVal = Number(raw.totalCashExpenses || 0);
          const totalBankExpensesVal = Number(raw.totalBankExpenses || 0);
          const totalProjectPurchaseCostVal = Number(raw.totalProjectPurchaseCost || 0);
          const totalProjectExtraExpensesVal = Number(raw.totalProjectExtraExpenses || 0);
          const totalProjectInvestedVal = Number(raw.totalProjectInvested || 0);
          const activeProjectsCapitalVal = Number(raw.activeProjectsCapital || 0);
          const totalProjectRevenueVal = Number(raw.totalProjectRevenue || 0);
          const realizedProjectNetPLVal = Number(raw.realizedProjectNetPL || 0);
          const totalProjectCashImpactVal =
            raw.totalProjectCashImpact !== undefined
              ? Number(raw.totalProjectCashImpact)
              : totalProjectRevenueVal - totalProjectInvestedVal;
          const netClubAvailVal =
            raw.netClubAvailableBalance !== undefined
              ? Number(raw.netClubAvailableBalance)
              : totalCollectedVal +
                totalAdmissionFeesVal +
                totalInterestVal -
                totalChargesVal -
                totalExpensesVal -
                totalProjectInvestedVal +
                totalProjectRevenueVal;
          const curBankVal =
            raw.currentBankBalance !== undefined
              ? Number(raw.currentBankBalance)
              : totalDepositedVal +
                totalBankAdmissionFeesVal +
                totalInterestVal -
                totalChargesVal -
                totalWithdrawalsVal -
                totalBankExpensesVal;
          const cashInHandVal =
            raw.cashInHandBalance !== undefined
              ? Number(raw.cashInHandBalance)
              : netClubAvailVal - curBankVal;

          const normalized: PublicClubHighlights = {
            totalPrincipalCollected: Number(raw.totalPrincipalCollected || 0),
            totalFineCollected: Number(raw.totalFineCollected || 0),
            totalCollected: totalCollectedVal,
            totalAdmissionFees: totalAdmissionFeesVal,
            totalCashAdmissionFees: totalCashAdmissionFeesVal,
            totalBankAdmissionFees: totalBankAdmissionFeesVal,
            totalActiveMembers: raw.totalActiveMembers !== undefined ? Number(raw.totalActiveMembers) : undefined,
            totalActiveShares: raw.totalActiveShares !== undefined ? Number(raw.totalActiveShares) : undefined,
            totalBankDeposited: totalDepositedVal,
            totalBankInterest: totalInterestVal,
            totalBankCharges: totalChargesVal,
            totalBankWithdrawals: totalWithdrawalsVal,
            totalClubExpenses: totalExpensesVal,
            totalCashExpenses: totalCashExpensesVal,
            totalBankExpenses: totalBankExpensesVal,
            totalProjectPurchaseCost: totalProjectPurchaseCostVal,
            totalProjectExtraExpenses: totalProjectExtraExpensesVal,
            totalProjectInvested: totalProjectInvestedVal,
            activeProjectsCapital: activeProjectsCapitalVal,
            totalProjectRevenue: totalProjectRevenueVal,
            realizedProjectNetPL: realizedProjectNetPLVal,
            totalProjectCashImpact: totalProjectCashImpactVal,
            netClubAvailableBalance: netClubAvailVal,
            currentBankBalance: curBankVal,
            cashInHandBalance: cashInHandVal,
            topFineContributors: Array.isArray(raw.topFineContributors)
              ? (raw.topFineContributors as TopFineContributor[]).map((c) => ({
                  ...c,
                  total_fine_paid: Number(c.total_fine_paid || 0),
                  fined_months: Number(c.fined_months || 0),
                }))
              : [],
            topPaymentContributors: Array.isArray(raw.topPaymentContributors)
              ? (raw.topPaymentContributors as TopPaymentContributor[]).map((c) => ({
                  ...c,
                  principal_paid: Number(c.principal_paid || 0),
                  fine_paid: Number(c.fine_paid || 0),
                  total_paid: Number(c.total_paid || 0),
                  paid_months: Number(c.paid_months || 0),
                }))
              : [],
            shareCohorts: Array.isArray(raw.shareCohorts)
              ? (raw.shareCohorts as ShareCohortMember[]).map((sc) => ({
                  id: sc.id ? String(sc.id) : undefined,
                  shares_count: Math.max(1, Number(sc.shares_count || 1)),
                  join_date: String(sc.join_date || '2024-04-01').slice(0, 10),
                  status: sc.status === 'inactive' ? 'inactive' : 'active',
                }))
              : undefined,
            datedPoolEvents: Array.isArray(raw.datedPoolEvents)
              ? (raw.datedPoolEvents as DatedPoolEvent[]).map((ev) => ({
                  event_type: ev.event_type,
                  event_date: String(ev.event_date || '2024-04-01').slice(0, 10),
                  amount: Number(ev.amount || 0),
                }))
              : undefined,
            updatedAt: new Date().toISOString(),
          };
          setRpcPublicHighlights(normalized);
          localStorage.setItem(PUBLIC_HIGHLIGHTS_CACHE_KEY, JSON.stringify(normalized));
        }
      } catch {
        // RPC may not be deployed yet; fallback gracefully
      }

      // 4B. Fetch Club Projects & Joint Investments (publicly readable for Landing Page & Member Portal)
      try {
        const { data: projData, error: projErr } = await client
          .from('club_projects')
          .select('*')
          .order('purchase_date', { ascending: false })
          .order('created_at', { ascending: false });

        if (!projErr && Array.isArray(projData)) {
          setSupabaseProjectsAvailable(true);
          setClubProjects(
            projData.map((row) => ({
              ...(row as ClubProject),
              purchase_price: Number((row as ClubProject).purchase_price || 0),
              sale_amount: Number((row as ClubProject).sale_amount || 0),
              project_expenses: normalizeProjectExpenses((row as ClubProject).project_expenses),
            }))
          );
        }
      } catch {
        // keep local clubProjects fallback if migration hasn't run yet
      }

      // 5. Fetch notifications & announcements for ANY authenticated user (Admin & Member)
      if (user) {
        await refreshNotifications();
        // Allow normal members to read their own share/name increase records via RLS
        if (!canAccessAdmin) {
          try {
            const { data: ownFeeData, error: ownFeeErr } = await client
              .from('member_fees')
              .select('*')
              .order('fee_date', { ascending: false })
              .order('created_at', { ascending: false });
            if (!ownFeeErr && Array.isArray(ownFeeData)) {
              setMemberFees(
                ownFeeData.map((row) => ({
                  ...(row as MemberFeeEntry),
                  amount: Number((row as MemberFeeEntry).amount || 0),
                  shares_added: Math.max(1, Number((row as MemberFeeEntry).shares_added || 1)),
                }))
              );
            }
          } catch {
            // RLS policy may not be deployed yet; fallback gracefully
          }
        }
      }

      // 6. Fetch Sonali Bank ledger & Club Expenses if Admin or President Viewer
      if (canAccessAdmin) {
        try {
          const { data: bankData, error: bankErr } = await client
            .from('bank_deposits')
            .select('*')
            .order('deposited_at', { ascending: false })
            .order('created_at', { ascending: false });

          if (!bankErr && Array.isArray(bankData)) {
            setSupabaseBankAvailable(true);
            const remoteRows: BankDeposit[] = bankData.map((row) => ({
              ...(row as BankDeposit),
              entry_type: ((row as BankDeposit).entry_type || 'deposit') as BankEntryType,
              amount: Number((row as BankDeposit).amount || 0),
            }));
            // Merge any local-only extras saved when Supabase entry_type column wasn't migrated yet
            let localExtras: BankDeposit[] = [];
            try {
              const rawExtras = localStorage.getItem(BANK_LOCAL_EXTRAS_KEY);
              if (rawExtras) {
                const parsed = JSON.parse(rawExtras);
                if (Array.isArray(parsed)) localExtras = parsed;
              }
            } catch { /* ignore */ }
            const merged = [...localExtras, ...remoteRows].sort((a, b) =>
              (b.deposited_at || '').localeCompare(a.deposited_at || '')
            );
            setBankDeposits(merged);
          }
        } catch {
          // keep local bankDeposits fallback
        }

        try {
          const { data: expData, error: expErr } = await client
            .from('club_expenses')
            .select('*')
            .order('expense_date', { ascending: false })
            .order('created_at', { ascending: false });

          if (!expErr && Array.isArray(expData)) {
            setSupabaseExpensesAvailable(true);
            setClubExpenses(
              expData.map((row) => ({
                ...(row as ClubExpense),
                amount: Number((row as ClubExpense).amount || 0),
              }))
            );
          }
        } catch {
          // keep local clubExpenses fallback
        }

        try {
          const { data: feeData, error: feeErr } = await client
            .from('member_fees')
            .select('*')
            .order('fee_date', { ascending: false })
            .order('created_at', { ascending: false });

          if (!feeErr && Array.isArray(feeData)) {
            setSupabaseMemberFeesAvailable(true);
            setMemberFees(
              feeData.map((row) => ({
                ...(row as MemberFeeEntry),
                amount: Number((row as MemberFeeEntry).amount || 0),
                shares_added: Math.max(1, Number((row as MemberFeeEntry).shares_added || 1)),
              }))
            );
          }
        } catch {
          // keep local memberFees fallback if migration hasn't run yet
        }

        try {
          const { data: auditData, error: auditErr } = await client
            .from('audit_logs')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(200);

          if (!auditErr && Array.isArray(auditData)) {
            setSupabaseAuditLogsAvailable(true);
            setAuditLogs(auditData as AuditLogEntry[]);
          }
        } catch {
          // keep local auditLogs fallback if migration hasn't run yet
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setSupabaseSyncedMembers(false);
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [canAccessAdmin, user, refreshNotifications]);

  useEffect(() => {
    if (isConfigured) {
      loadSupabaseData();
    } else {
      setIsLoading(false);
    }
  }, [isConfigured, user?.id, loadSupabaseData]);

  // Subscribe to Realtime notifications & announcements + 15s poll + focus refresh when logged in
  useEffect(() => {
    const client = getSupabaseClient();
    if (!user || !isConfigured || !client) return;

    const channel = client
      .channel(`portal-notifications-${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications' },
        (payload) => {
          const incoming = payload.new as ClubNotification;
          setSupabaseNotificationsAvailable(true);
          setNotifications(prev => {
            if (prev.some(n => n.id === incoming.id)) return prev;
            return [incoming, ...prev].slice(0, 80);
          });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'announcements' },
        () => {
          refreshNotifications();
        }
      )
      .subscribe();

    const timer = setInterval(() => {
      refreshNotifications();
    }, 15000);

    const handleFocus = () => {
      refreshNotifications();
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', handleFocus);
      client.removeChannel(channel);
    };
  }, [user, isConfigured, refreshNotifications]);

  // Combine dues with member details and local proof URL fallback
  const enrichedDues = useMemo(() => {
    const memberMap = new Map<string, Member>();
    members.forEach(m => memberMap.set(m.id, m));

    return monthlyDues.map(due => {
      const dueKey = `due:${due.member_id}:${due.year}:${due.month}`;
      return {
        ...due,
        proof_image_url: due.proof_image_url || proofLinksMap[dueKey] || null,
        member: memberMap.get(due.member_id),
      };
    });
  }, [members, monthlyDues, proofLinksMap]);

  const resolvedBankDeposits = useMemo(() => {
    return bankDeposits.map((b) => ({
      ...b,
      proof_image_url: b.proof_image_url || proofLinksMap[`bank:${b.id}`] || null,
    }));
  }, [bankDeposits, proofLinksMap]);

  // Active Member Private Record (strict matching — never trusts mutable metadata or fuzzy names)
  const myMemberRecord = useMemo<Member | null>(() => {
    if (!user) return null;

    // 1. Primary authoritative match: verified auth_user_id
    let matched = members.find((m) => m.auth_user_id === user.id);

    // 2. Fallback only when member has a matching registered email
    const userEmail = (user.email || '').toLowerCase().trim();
    if (!matched && userEmail) {
      matched = members.find((m) => m.email && m.email.toLowerCase().trim() === userEmail);
    }

    return matched || null;
  }, [members, user]);

  // Verified server-side account linking (never trusts client-supplied member_code hijacking)
  const linkMyMemberAccount = async (_memberCode: string) => {
    if (!user) {
      return { success: false, error: 'অনুগ্রহ করে আগে লগইন করুন।' };
    }

    const client = getSupabaseClient();
    if (!client) {
      return { success: false, error: 'ডাটাবেজ সংযোগ পাওয়া যায়নি।' };
    }

    try {
      const { data: linkedId, error: rpcErr } = await client.rpc('link_my_member_by_auth');
      if (rpcErr || !linkedId) {
        return {
          success: false,
          error: 'আপনার ভেরিফাইড ইমেইলের সাথে কোনো সদস্য অ্যাকাউন্ট মেলেনি। কোষাধ্যক্ষের সাথে যোগাযোগ করুন।',
        };
      }
      await loadSupabaseData();
      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: msg };
    }
  };

  const refreshAuditLogs = useCallback(async () => {
    if (!canAccessAdmin) return;
    const client = getSupabaseClient();
    if (!client) return;
    try {
      const { data: auditData, error: auditErr } = await client
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);
      if (!auditErr && Array.isArray(auditData)) {
        setSupabaseAuditLogsAvailable(true);
        setAuditLogs(auditData as AuditLogEntry[]);
      }
    } catch {
      // keep existing logs
    }
  }, [canAccessAdmin]);

  const appendLocalAuditLog = useCallback(
    (entry: {
      action: AuditLogAction;
      entity_type: string;
      entity_id?: string | null;
      summary: string;
      old_values?: Record<string, unknown> | null;
      new_values?: Record<string, unknown> | null;
    }) => {
      if (supabaseAuditLogsAvailable) {
        // When live DB triggers are active, refresh from authoritative audit_logs table
        void refreshAuditLogs();
        return;
      }
      const nextItem: AuditLogEntry = {
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        actor_user_id: user?.id || null,
        actor_email: user?.email || null,
        actor_role: isAdmin ? 'admin' : 'member',
        action: entry.action,
        entity_type: entry.entity_type,
        entity_id: entry.entity_id || null,
        summary: entry.summary,
        old_values: entry.old_values || null,
        new_values: entry.new_values || null,
        created_at: new Date().toISOString(),
      };
      setAuditLogs((prev) => {
        const updated = [nextItem, ...prev].slice(0, 200);
        try {
          localStorage.setItem(AUDIT_LOGS_STORAGE_KEY, JSON.stringify(updated));
        } catch { /* ignore */ }
        return updated;
      });
    },
    [supabaseAuditLogsAvailable, refreshAuditLogs, user?.id, user?.email, isAdmin]
  );

  // Authenticated Safe Directory (strips private DOB/birth year/father/fees; resolves contact phone for authenticated WhatsApp wishes)
  const memberDirectory = useMemo<AuthenticatedMemberDirectoryItem[]>(() => {
    const phoneById = new Map<string, string>();
    const phoneByCode = new Map<string, string>();
    INITIAL_MEMBERS.forEach((m) => {
      if (m.phone) {
        phoneById.set(m.id, m.phone);
        phoneByCode.set(m.member_code.toUpperCase(), m.phone);
      }
    });
    members.forEach((m) => {
      if (m.phone) {
        phoneById.set(m.id, m.phone);
        phoneByCode.set(m.member_code.toUpperCase(), m.phone);
      }
    });

    if (rpcDirectory && rpcDirectory.length > 0) {
      return rpcDirectory.map((d) => ({
        ...d,
        phone:
          d.phone ||
          phoneById.get(d.id) ||
          phoneByCode.get((d.member_code || '').toUpperCase()) ||
          null,
        facebook_url: d.facebook_url || null,
      }));
    }
    if (canAccessAdmin || !supabaseSyncedMembers) {
      return members
        .filter((m) => m.status === 'active')
        .map((m) => {
          const md = extractMonthDayFromDob(m.date_of_birth);
          return {
            id: m.id,
            member_code: m.member_code,
            full_name: m.full_name,
            profile_image_url: m.profile_image_url || null,
            designation: m.designation || 'Member',
            status: m.status,
            blood_group: m.blood_group || null,
            birth_month: md?.month ?? null,
            birth_day: md?.day ?? null,
            phone:
              m.phone ||
              phoneById.get(m.id) ||
              phoneByCode.get((m.member_code || '').toUpperCase()) ||
              null,
            facebook_url: m.facebook_url || null,
          };
        });
    }
    return publicMembers.map((pm) => {
      const md =
        myMemberRecord && myMemberRecord.id === pm.id
          ? extractMonthDayFromDob(myMemberRecord.date_of_birth)
          : null;
      return {
        id: pm.id,
        member_code: pm.member_code,
        full_name: pm.full_name,
        profile_image_url: pm.profile_image_url || null,
        designation: pm.designation || 'Member',
        status: pm.status,
        blood_group: myMemberRecord && myMemberRecord.id === pm.id ? myMemberRecord.blood_group || null : pm.blood_group || null,
        birth_month: md?.month ?? null,
        birth_day: md?.day ?? null,
        phone:
          (myMemberRecord && myMemberRecord.id === pm.id ? myMemberRecord.phone : null) ||
          phoneById.get(pm.id) ||
          phoneByCode.get((pm.member_code || '').toUpperCase()) ||
          null,
        facebook_url:
          (myMemberRecord && myMemberRecord.id === pm.id ? myMemberRecord.facebook_url : null) ||
          pm.facebook_url ||
          null,
      };
    });
  }, [rpcDirectory, canAccessAdmin, supabaseSyncedMembers, members, publicMembers, myMemberRecord]);

  // Combined 7-day Upcoming Birthdays in Asia/Dhaka (used by notifications & sliced to 0..2 days for celebration cards)
  const upcoming7DayBirthdays = useMemo<BirthdayHighlight[]>(() => {
    const mergedMap = new Map<string, BirthdayHighlight>();

    const fromRpc = rpcBirthdayHighlights || [];
    const fromMembers = getUpcomingBirthdayHighlightsFromList(members, 7);
    const fromDirectory = getUpcomingBirthdayHighlightsFromList(memberDirectory, 7);
    const fromSelf = myMemberRecord ? getUpcomingBirthdayHighlightsFromList([myMemberRecord], 7) : [];

    // Prefer live local/self updates first, then full members, directory, and RPC highlights
    [...fromRpc, ...fromDirectory, ...fromMembers, ...fromSelf].forEach((item) => {
      if (item.days_until < 0 || item.days_until > 7) return;
      mergedMap.set(item.id, item);
    });

    const avatarById = new Map<string, string>();
    const avatarByCode = new Map<string, string>();
    const registerAvatar = (id?: string, code?: string, url?: string | null) => {
      const clean = (url || '').trim();
      if (!clean) return;
      if (id && !avatarById.has(id)) avatarById.set(id, clean);
      if (code && !avatarByCode.has(code.toUpperCase())) avatarByCode.set(code.toUpperCase(), clean);
    };

    members.forEach((m) => registerAvatar(m.id, m.member_code, m.profile_image_url));
    memberDirectory.forEach((m) => registerAvatar(m.id, m.member_code, m.profile_image_url));
    publicMembers.forEach((m) => registerAvatar(m.id, m.member_code, m.profile_image_url));
    INITIAL_MEMBERS.forEach((m) => registerAvatar(m.id, m.member_code, m.profile_image_url));

    return Array.from(mergedMap.values())
      .map((item) => {
        const resolvedUrl =
          (item.profile_image_url || '').trim() ||
          avatarById.get(item.id) ||
          avatarByCode.get((item.member_code || '').toUpperCase()) ||
          null;
        return {
          ...item,
          profile_image_url: resolvedUrl,
        };
      })
      .sort((a, b) => a.days_until - b.days_until || a.member_code.localeCompare(b.member_code));
  }, [rpcBirthdayHighlights, members, memberDirectory, publicMembers, myMemberRecord]);

  // Strict 2-day Celebration Highlights (0 .. 2 days prior in Asia/Dhaka, ZERO birth year exposed)
  const upcomingBirthdayHighlights = useMemo<BirthdayHighlight[]>(
    () => upcoming7DayBirthdays.filter((item) => item.days_until >= 0 && item.days_until <= 2),
    [upcoming7DayBirthdays]
  );

  // Update member's own phone number & notify admin
  const updateMyContactPhone = async (phone: string) => {
    return updateMyMemberProfile({ phone });
  };

  // Update member's own phone, private date_of_birth, blood_group, and facebook_url
  const updateMyMemberProfile = async (params: {
    phone?: string;
    date_of_birth?: string | null;
    blood_group?: string | null;
    facebook_url?: string | null;
  }) => {
    if (!user || !myMemberRecord) {
      return { success: false, error: 'Member profile not found.' };
    }

    const cleanPhone = params.phone !== undefined ? params.phone.trim() : myMemberRecord.phone || '';
    const rawBlood =
      params.blood_group !== undefined
        ? (params.blood_group || '').trim().toUpperCase()
        : myMemberRecord.blood_group || '';
    const cleanBlood = rawBlood || null;

    if (cleanBlood && !BLOOD_GROUPS.includes(cleanBlood as (typeof BLOOD_GROUPS)[number])) {
      return { success: false, error: 'Invalid blood group selected.' };
    }

    let nextFacebook = myMemberRecord.facebook_url || null;
    let clearFacebook = false;
    if (params.facebook_url !== undefined) {
      const fbNorm = normalizeFacebookInput(params.facebook_url || '');
      if (!fbNorm.valid) {
        return { success: false, error: fbNorm.error || 'Invalid Facebook ID or profile link.' };
      }
      nextFacebook = fbNorm.url;
      clearFacebook = fbNorm.url === null;
    }

    const clearDob = params.date_of_birth === null || params.date_of_birth === '';
    const nextDob =
      params.date_of_birth === undefined
        ? myMemberRecord.date_of_birth || null
        : clearDob
        ? null
        : params.date_of_birth;

    const client = getSupabaseClient();
    if (client && supabaseSyncedMembers) {
      try {
        const { error: rpcErr } = await client.rpc('update_my_member_profile', {
          p_phone: cleanPhone || null,
          p_date_of_birth: nextDob,
          p_blood_group: cleanBlood,
          p_clear_dob: clearDob,
          p_facebook_url: nextFacebook,
          p_clear_facebook: clearFacebook,
        });
        if (rpcErr) {
          // Fallback to 4-arg RPC if latest Facebook migration is pending on remote DB
          const { error: legacyRpcErr } = await client.rpc('update_my_member_profile', {
            p_phone: cleanPhone || null,
            p_date_of_birth: nextDob,
            p_blood_group: cleanBlood,
            p_clear_dob: clearDob,
          });
          if (legacyRpcErr && cleanPhone) {
            await client.rpc('update_my_member_phone', { p_phone: cleanPhone });
          }
        }
      } catch {
        // continue with optimistic local update
      }
    }

    setMembers(prev =>
      prev.map(m =>
        m.id === myMemberRecord.id
          ? {
              ...m,
              phone: cleanPhone || null,
              date_of_birth: nextDob,
              blood_group: cleanBlood,
              facebook_url: nextFacebook,
              updated_at: new Date().toISOString(),
            }
          : m
      )
    );

    const md = extractMonthDayFromDob(nextDob);
    setPublicMembers((prev) =>
      prev.map((pm) =>
        pm.id === myMemberRecord.id
          ? { ...pm, blood_group: cleanBlood, facebook_url: nextFacebook }
          : pm
      )
    );
    setRpcDirectory((prev) =>
      prev
        ? prev.map((item) =>
            item.id === myMemberRecord.id
              ? {
                  ...item,
                  blood_group: cleanBlood,
                  facebook_url: nextFacebook,
                  birth_month: md?.month ?? null,
                  birth_day: md?.day ?? null,
                }
              : item
          )
        : prev
    );

    await logMemberActivity({
      actorUserId: user.id,
      memberId: myMemberRecord.id,
      memberCode: myMemberRecord.member_code,
      memberName: myMemberRecord.full_name,
      audience: 'admin',
      eventType: 'profile_updated',
      title: 'Member Profile Updated',
      message: `${myMemberRecord.full_name} (${myMemberRecord.member_code}) updated their personal profile details.`,
    });

    return { success: true };
  };

  // Log scoped activity / announcement / payment / birthday notification
  const logMemberActivity = useCallback(async (params: LogActivityParams) => {
    const client = getSupabaseClient();
    let resolvedActorId = params.actorUserId ?? user?.id ?? null;

    if (client && !resolvedActorId) {
      try {
        const { data: sessionData } = await client.auth.getSession();
        resolvedActorId = sessionData.session?.user?.id ?? null;
      } catch {
        // ignore
      }
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const safeMemberId = params.memberId && uuidRegex.test(params.memberId) ? params.memberId : null;
    const safeTargetMemberId =
      params.targetMemberId && uuidRegex.test(params.targetMemberId) ? params.targetMemberId : null;
    const safeAnnouncementId =
      params.announcementId && uuidRegex.test(params.announcementId) ? params.announcementId : null;

    const audience: NotificationAudience = params.audience || 'admin';
    const newNotif: ClubNotification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      actor_user_id: resolvedActorId,
      member_id: safeMemberId,
      target_member_id: safeTargetMemberId,
      announcement_id: safeAnnouncementId,
      member_code: params.memberCode ?? null,
      member_name: params.memberName,
      audience,
      event_type: params.eventType,
      title: params.title,
      message: params.message,
      metadata: params.metadata || {},
      dedup_key: params.dedupKey ?? null,
      is_read: false,
      created_at: new Date().toISOString(),
    };

    if (client && resolvedActorId) {
      // 1. Preferred safe path for member-to-admin activity alerts: SECURITY DEFINER RPC
      // Avoids INSERT ... RETURNING * SELECT RLS errors when strict notification isolation is active.
      if (
        audience === 'admin' &&
        (params.eventType === 'member_login' ||
          params.eventType === 'member_logout' ||
          params.eventType === 'password_changed' ||
          params.eventType === 'profile_updated' ||
          params.eventType === 'payment_notice')
      ) {
        try {
          const { data: rpcId, error: rpcErr } = await client.rpc('log_member_activity', {
            p_member_id: safeMemberId,
            p_member_code: params.memberCode ?? null,
            p_member_name: params.memberName,
            p_event_type: params.eventType,
            p_title: params.title,
            p_message: params.message,
            p_metadata: params.metadata || {},
          });
          if (!rpcErr) {
            setSupabaseNotificationsAvailable(true);
            if (canAccessAdmin) {
              const stored = rpcId ? { ...newNotif, id: String(rpcId) } : newNotif;
              setNotifications((prev) =>
                prev.some((n) => n.id === stored.id) ? prev : [stored, ...prev].slice(0, 100)
              );
            }
            return;
          }
        } catch {
          // fall through to direct insert without .select()
        }
      }

      try {
        const payload = {
          actor_user_id: resolvedActorId,
          member_id: safeMemberId,
          target_member_id: safeTargetMemberId,
          announcement_id: safeAnnouncementId,
          member_code: params.memberCode ?? null,
          member_name: params.memberName,
          audience,
          event_type: params.eventType,
          title: params.title,
          message: params.message,
          metadata: params.metadata || {},
          dedup_key: params.dedupKey ?? null,
          is_read: false,
        };

        // Never chain .select() for non-admin writes to audience='admin' (blocked by strict SELECT RLS RETURNING *)
        let insErr: { code?: string; message?: string } | null = null;
        let insertedRow: ClubNotification | null = null;

        if (canAccessAdmin && audience !== 'member') {
          const res = await client.from('notifications').insert([payload]).select().maybeSingle();
          insErr = res.error;
          insertedRow = res.data as ClubNotification | null;
        } else {
          const res = await client.from('notifications').insert([payload]);
          insErr = res.error;
        }

        // Graceful fallback ONLY for admin audit logs on legacy schemas missing `audience`
        if (
          insErr &&
          (insErr.code === '42703' ||
            insErr.code === 'PGRST204' ||
            (insErr.message || '').toLowerCase().includes('audience'))
        ) {
          if (audience === 'admin') {
            const legacyRetry = await client.from('notifications').insert([
              {
                actor_user_id: resolvedActorId,
                member_id: safeMemberId,
                member_code: params.memberCode ?? null,
                member_name: params.memberName,
                event_type: params.eventType,
                title: params.title,
                message: params.message,
                is_read: false,
              },
            ]);
            insErr = legacyRetry.error;
          }
        }

        if (!insErr) {
          setSupabaseNotificationsAvailable(true);
          if (canAccessAdmin || audience !== 'admin') {
            const storedNotif = insertedRow || newNotif;
            setNotifications((prev) => {
              if (params.dedupKey && prev.some((n) => n.dedup_key === params.dedupKey)) return prev;
              if (prev.some((n) => n.id === storedNotif.id)) return prev;
              return [storedNotif, ...prev].slice(0, 100);
            });
          }
          return;
        }
      } catch {
        // fallback to local notifications below
      }
    }

    if (canAccessAdmin || audience !== 'admin') {
      setNotifications((prev) => {
        if (params.dedupKey && prev.some((n) => n.dedup_key === params.dedupKey)) return prev;
        const next = [newNotif, ...prev].slice(0, 80);
        localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(next));
        return next;
      });
    }
  }, [user?.id, canAccessAdmin]);

  // Idempotent Birthday Reminder Notification Sync (Upcoming 7 days in Asia/Dhaka, zero birth year)
  useEffect(() => {
    if (!user || isLoading || upcoming7DayBirthdays.length === 0) return;

    const unsynced = upcoming7DayBirthdays.filter((b) => {
      const targetYear = b.target_year || new Date().getFullYear();
      const key = `${user.id}:bday-${b.id}-${targetYear}`;
      return !syncedBirthdayKeysRef.current.has(key);
    });
    if (unsynced.length === 0) return;

    unsynced.forEach((b) => {
      const targetYear = b.target_year || new Date().getFullYear();
      syncedBirthdayKeysRef.current.add(`${user.id}:bday-${b.id}-${targetYear}`);
    });

    const runDbSync = async () => {
      const client = getSupabaseClient();
      if (client && isConfigured && supabaseSyncedMembers) {
        try {
          const { data: insertedCount, error: rpcErr } = await client.rpc(
            'sync_upcoming_birthday_notifications',
            { p_days_ahead: 7 }
          );
          if (!rpcErr && Number(insertedCount || 0) > 0) {
            await refreshNotifications();
          }
        } catch {
          // scopedNotifications deterministically synthesizes birthday alerts even if RPC is absent
        }
      }
    };

    runDbSync();
  }, [user, isLoading, upcoming7DayBirthdays, isConfigured, supabaseSyncedMembers, refreshNotifications]);

  // Deterministic 7-day Upcoming Birthday Broadcast Items (shared by both Member & Admin bells)
  const syntheticBirthdayBroadcasts = useMemo<ClubNotification[]>(() => {
    if (!user) return [];

    const existingDedupKeys = new Set(
      notifications.map((n) => n.dedup_key).filter((k): k is string => Boolean(k))
    );
    const existingBirthdayMemberIds = new Set(
      notifications
        .filter((n) => n.event_type === 'birthday_reminder' && n.member_id)
        .map((n) => n.member_id as string)
    );

    const list: ClubNotification[] = [];
    const todayDhaka = getDhakaTodayParts();
    const currentYear = todayDhaka.year;
    // Anchor synthetic daily birthday reminders to today's Dhaka 00:00 (UTC-6h) so real-time logins & payments stay above them
    const syntheticTimestamp = new Date(
      Date.UTC(todayDhaka.year, todayDhaka.month - 1, todayDhaka.day, 0, 0, 0) - 6 * 3600 * 1000
    ).toISOString();

    upcoming7DayBirthdays.forEach((b) => {
      const targetYear = b.target_year || currentYear;
      const dedupKey = `bday-${b.id}-${targetYear}`;
      if (existingDedupKeys.has(dedupKey) || existingBirthdayMemberIds.has(b.id)) {
        return;
      }

      const notifId = `notif-${dedupKey}`;
      const dateLabel = formatBirthdayMonthDay(b.birth_month, b.birth_day, false);
      const timingPhrase =
        b.days_until === 0
          ? 'today'
          : b.days_until === 1
          ? 'tomorrow'
          : `in ${b.days_until} days`;

      const title =
        b.days_until === 0
          ? `Happy Birthday, ${b.full_name}!`
          : `Upcoming Birthday: ${b.full_name}`;
      const message =
        b.days_until === 0
          ? `Today (${dateLabel}) is ${b.full_name} (${b.member_code})'s birthday. Send warm wishes from Bondhon 2017!`
          : `${b.full_name} (${b.member_code}) has a birthday ${timingPhrase} on ${dateLabel}.`;

      list.push({
        id: notifId,
        member_id: b.id,
        member_code: b.member_code,
        member_name: b.full_name,
        audience: 'all_members',
        event_type: 'birthday_reminder',
        title,
        message,
        metadata: {
          birth_month: b.birth_month,
          birth_day: b.birth_day,
          days_until: b.days_until,
          date_label: dateLabel,
        },
        dedup_key: dedupKey,
        is_read: readNotifIds.has(notifId),
        created_at: syntheticTimestamp,
      });
    });

    return list;
  }, [user, notifications, upcoming7DayBirthdays, readNotifIds]);

  // 1. STRICTLY SCOPED MEMBER NOTIFICATIONS:
  // Only targeted to `myMemberRecord.id` (payment receipts + personal due notices) and club-wide broadcasts (`all_members`).
  // Never leaks Admin audit logs (`audience === 'admin'`) or other members' personal notifications!
  const memberNotifications = useMemo<ClubNotification[]>(() => {
    if (!user) return [];

    const myRealDues = myMemberRecord
      ? enrichedDues.filter((d) => d.member_id === myMemberRecord.id)
      : [];
    const myCompleteLedger = myMemberRecord
      ? buildMemberCompleteLedger(myMemberRecord, myRealDues)
      : [];
    const myShares = Math.max(1, Number(myMemberRecord?.shares_count || 1));

    const dbVisible = notifications
      .filter((n) => {
        const aud = n.audience || 'admin';
        if (aud === 'admin') return false;

        if (aud === 'all_members') return true;

        if (aud === 'member') {
          if (!myMemberRecord || !n.target_member_id || n.target_member_id !== myMemberRecord.id) {
            return false;
          }

          // Hide stale unpaid due-reminder notices ONLY once ALL included billing months (principal + fine) are settled
          const isDueReminderNotif =
            n.event_type === 'payment_notice' &&
            (n.dedup_key?.startsWith('due-rem-') ||
              (n.metadata &&
                (Array.isArray(n.metadata.periods) ||
                  (typeof n.metadata.billing_month === 'number' &&
                    typeof n.metadata.billing_year === 'number'))));

          if (isDueReminderNotif) {
            const periodsMeta = Array.isArray(n.metadata?.periods)
              ? (n.metadata.periods as { month?: number; year?: number }[]).filter(
                  (p) => typeof p.month === 'number' && typeof p.year === 'number'
                )
              : [];

            if (periodsMeta.length > 0) {
              const anyStillOutstanding = periodsMeta.some((p) => {
                const row = myCompleteLedger.find(
                  (r) => Number(r.month) === p.month && Number(r.year) === p.year
                );
                if (!row) return false;
                return calculateDueBreakdown(row, myShares).totalOutstanding > 0;
              });
              if (!anyStillOutstanding) return false;
            } else {
              const metaMonth =
                n.metadata && typeof n.metadata.billing_month === 'number'
                  ? n.metadata.billing_month
                  : (() => {
                      const match = n.dedup_key?.match(/^due-rem-(\d{4})-(\d{2})-/);
                      return match ? Number(match[2]) : null;
                    })();
              const metaYear =
                n.metadata && typeof n.metadata.billing_year === 'number'
                  ? n.metadata.billing_year
                  : (() => {
                      const match = n.dedup_key?.match(/^due-rem-(\d{4})-(\d{2})-/);
                      return match ? Number(match[1]) : null;
                    })();

              if (metaMonth && metaYear) {
                const stillUnpaid = isMemberUnpaidForPeriod(myMemberRecord, enrichedDues, metaMonth, metaYear);
                if (!stillUnpaid) return false;
              }
            }
          }

          return true;
        }

        return false;
      })
      .map((n) => ({
        ...n,
        is_read: Boolean(n.is_read) || readNotifIds.has(n.id),
      }));

    return [...dbVisible, ...syntheticBirthdayBroadcasts].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [user, notifications, myMemberRecord, enrichedDues, readNotifIds, syntheticBirthdayBroadcasts]);

  // 2. STRICTLY SCOPED ADMIN NOTIFICATIONS:
  // Only `audience === 'admin'` (logins, logouts, profile updates, member messages to admin, dispatch summaries)
  // and `audience === 'all_members'` (announcements & birthdays).
  // Strictly EXCLUDES individual member receipts & targeted due notices meant for specific members!
  const adminNotifications = useMemo<ClubNotification[]>(() => {
    if (!user || !canAccessAdmin) return [];

    const dbVisible = notifications
      .filter((n) => {
        const aud = n.audience || 'admin';
        return aud === 'admin' || aud === 'all_members';
      })
      .map((n) => ({
        ...n,
        is_read: Boolean(n.is_read) || readNotifIds.has(n.id),
      }));

    return [...dbVisible, ...syntheticBirthdayBroadcasts].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [user, canAccessAdmin, notifications, readNotifIds, syntheticBirthdayBroadcasts]);

  const isValidUuid = (val: string) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val);

  const markNotificationAsRead = async (id: string) => {
    const targetRow = notifications.find((n) => n.id === id);

    setReadNotifIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      persistReadIds(next);
      return next;
    });
    setNotifications(prev => prev.map(n => (n.id === id ? { ...n, is_read: true } : n)));

    const client = getSupabaseClient();
    if (client && supabaseNotificationsAvailable && user && isValidUuid(id)) {
      try {
        await client
          .from('notification_reads')
          .upsert([{ notification_id: id, user_id: user.id }], {
            onConflict: 'notification_id,user_id',
          });
      } catch { /* ignore */ }
      if (isAdmin && targetRow && (targetRow.audience || 'admin') === 'admin') {
        try {
          await client.from('notifications').update({ is_read: true }).eq('id', id);
        } catch { /* ignore */ }
      }
    }
  };

  const markAllNotificationsAsRead = async (scope: 'admin' | 'member' = 'member') => {
    const activeList = scope === 'admin' ? adminNotifications : memberNotifications;
    const idsToMark = activeList.filter((n) => !n.is_read).map((n) => n.id);
    if (idsToMark.length === 0) return;

    setReadNotifIds((prev) => {
      const next = new Set(prev);
      idsToMark.forEach((id) => next.add(id));
      persistReadIds(next);
      return next;
    });
    setNotifications(prev => prev.map(n => (idsToMark.includes(n.id) ? { ...n, is_read: true } : n)));

    const uuidIds = idsToMark.filter(isValidUuid);
    const client = getSupabaseClient();
    if (client && supabaseNotificationsAvailable && user && uuidIds.length > 0) {
      try {
        await client
          .from('notification_reads')
          .upsert(
            uuidIds.map((notification_id) => ({ notification_id, user_id: user.id })),
            { onConflict: 'notification_id,user_id' }
          );
      } catch { /* ignore */ }
      if (isAdmin && scope === 'admin') {
        const adminOnlyUuids = activeList
          .filter((n) => (n.audience || 'admin') === 'admin' && isValidUuid(n.id))
          .map((n) => n.id);
        if (adminOnlyUuids.length > 0) {
          try {
            await client.from('notifications').update({ is_read: true }).in('id', adminOnlyUuids);
          } catch { /* ignore */ }
        }
      }
    }
  };

  const clearNotifications = async () => {
    if (!isAdmin) return;
    setNotifications((prev) => prev.filter((n) => (n.audience || 'admin') !== 'admin'));
    const client = getSupabaseClient();
    if (client && supabaseNotificationsAvailable && isAdmin) {
      try {
        await client.from('notifications').delete().eq('audience', 'admin');
      } catch { /* ignore */ }
    }
  };

  const unreadNotificationCount = useMemo(
    () => memberNotifications.filter(n => !n.is_read).length,
    [memberNotifications]
  );

  const adminUnreadNotificationCount = useMemo(
    () => adminNotifications.filter(n => !n.is_read).length,
    [adminNotifications]
  );

  // Admin: Publish Official Club Announcement + Broadcast Notification
  const publishAnnouncement = async (params: {
    title: string;
    body: string;
    category?: AnnouncementCategory;
  }) => {
    if (!isAdmin || !user) {
      return { success: false, error: 'Unauthorized: Only Admins can publish announcements.' };
    }
    const cleanTitle = params.title.trim();
    const cleanBody = params.body.trim();
    if (!cleanTitle || !cleanBody) {
      return { success: false, error: 'Announcement title and description are required.' };
    }

    const authorName =
      myMemberRecord?.full_name || profile?.full_name || 'Club Admin';
    const category: AnnouncementCategory = params.category || 'general';
    const client = getSupabaseClient();

    let createdAnnouncement: ClubAnnouncement = {
      id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      body: cleanBody,
      category,
      created_by: user.id,
      author_name: authorName,
      created_at: new Date().toISOString(),
    };

    if (client && supabaseSyncedMembers) {
      try {
        const { data, error: insErr } = await client
          .from('announcements')
          .insert([{
            title: cleanTitle,
            body: cleanBody,
            category,
            created_by: user.id,
            author_name: authorName,
          }])
          .select()
          .single();

        if (!insErr && data) {
          setSupabaseAnnouncementsAvailable(true);
          createdAnnouncement = data as ClubAnnouncement;
        }
      } catch {
        // fallback to local announcement
      }
    }

    setAnnouncements((prev) => [createdAnnouncement, ...prev]);

    const excerpt =
      cleanBody.length > 140 ? `${cleanBody.slice(0, 137)}...` : cleanBody;

    await logMemberActivity({
      actorUserId: user.id,
      announcementId: createdAnnouncement.id,
      memberName: authorName,
      audience: 'all_members',
      eventType: 'announcement',
      title: cleanTitle,
      message: excerpt,
      metadata: {
        announcementId: createdAnnouncement.id,
        category,
        fullBody: cleanBody,
        authorName,
      },
    });

    return { success: true };
  };

  const deleteAnnouncement = async (id: string) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can delete announcements.' };
    }
    const client = getSupabaseClient();
    if (client && supabaseAnnouncementsAvailable) {
      try {
        const { error: delErr } = await client.from('announcements').delete().eq('id', id);
        if (delErr) throw delErr;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    setNotifications((prev) => prev.filter((n) => n.announcement_id !== id));
    return { success: true };
  };

  // Complete month-by-month personal ledger (synthesizes unentered months from join_date to current billing cycle)
  const myDues = useMemo<MonthlyDueWithMeta[]>(() => {
    if (!myMemberRecord) return [];
    const realDues = enrichedDues.filter((d) => d.member_id === myMemberRecord.id);
    return buildMemberCompleteLedger(myMemberRecord, realDues, new Date());
  }, [enrichedDues, myMemberRecord]);

  // Real-time Personal Financial Summary (includes unentered months & automatic late fines after 12th)
  const myFinancialSummary = useMemo<MemberFinancialSummary>(() => {
    if (!myMemberRecord) {
      return {
        totalBilled: 0,
        totalPaid: 0,
        totalPaidMonths: 0,
        totalOutstanding: 0,
        principalOutstanding: 0,
        totalFineCharged: 0,
        totalFinePaid: 0,
        totalFinePending: 0,
        unpaidMonthsCount: 0,
        currentStatus: 'unpaid',
        lastPaymentDate: null,
        monthlyContribution: defaultDueAmount,
      };
    }
    const realDues = enrichedDues.filter((d) => d.member_id === myMemberRecord.id);
    return computeMemberFinancialSummary(myMemberRecord, realDues, new Date());
  }, [enrichedDues, myMemberRecord, defaultDueAmount]);

  // Club-wide standard monthly target across all active shares (34 shares × 500 = ৳17,000)
  const clubMonthlyTarget = useMemo<number>(() => {
    const activeTotal = members
      .filter(m => m.status === 'active')
      .reduce((sum, m) => sum + Number(m.monthly_contribution || (m.shares_count || 1) * defaultDueAmount), 0);
    return activeTotal > 0 ? activeTotal : 17000;
  }, [members, defaultDueAmount]);

  // Admin Dashboard Global Stats (always anchored to ৳17,000 monthly target)
  const stats = useMemo<ClubStats>(() => {
    const active = members.filter(m => m.status === 'active');
    const inactive = members.filter(m => m.status === 'inactive');

    const monthDues = enrichedDues.filter(
      d => d.month === selectedMonth && d.year === selectedYear
    );

    const duesTarget = monthDues.reduce((sum, d) => sum + Number(d.amount_due), 0);
    const monthlyTarget = Math.max(clubMonthlyTarget, duesTarget);
    const totalCollected = monthDues.reduce((sum, d) => sum + Number(d.amount_paid), 0);
    const totalOutstanding = Math.max(0, monthlyTarget - totalCollected);

    const paidMembersCount = monthDues.filter(d => d.status === 'paid').length;
    const partialMembersCount = monthDues.filter(d => d.status === 'partial').length;
    const unpaidMembersCount = Math.max(0, active.length - paidMembersCount - partialMembersCount);

    const collectionRate = monthlyTarget > 0 ? Math.round((totalCollected / monthlyTarget) * 100) : 0;

    return {
      totalMembers: members.length,
      activeMembers: active.length,
      inactiveMembers: inactive.length,
      monthlyTarget,
      totalCollected,
      totalOutstanding,
      paidMembersCount,
      unpaidMembersCount,
      partialMembersCount,
      collectionRate,
    };
  }, [members, enrichedDues, selectedMonth, selectedYear, clubMonthlyTarget]);

  // 12-Month Summaries for Selected Fiscal Year (anchored to ৳17,000/month target)
  const monthSummaries = useMemo<MonthSummary[]>(() => {
    const activeCount = members.filter(m => m.status === 'active').length;

    return MONTH_NAMES.map((name, idx) => {
      const monthNum = idx + 1;
      const duesForMonth = enrichedDues.filter(
        d => d.month === monthNum && d.year === selectedYear
      );

      const duesTarget = duesForMonth.reduce((acc, d) => acc + Number(d.amount_due), 0);
      const target = Math.max(clubMonthlyTarget, duesTarget);
      const collected = duesForMonth.reduce((acc, d) => acc + Number(d.amount_paid), 0);
      const outstanding = Math.max(0, target - collected);
      const paidCount = duesForMonth.filter(d => d.status === 'paid').length;
      const partialCount = duesForMonth.filter(d => d.status === 'partial').length;
      const unpaidCount = Math.max(0, activeCount - paidCount - partialCount);
      const collectionRate = target > 0 ? Math.round((collected / target) * 100) : 0;

      return {
        month: monthNum,
        year: selectedYear,
        monthKey: `${selectedYear}-${String(monthNum).padStart(2, '0')}`,
        label: `${name} ${selectedYear}`,
        shortLabel: SHORT_MONTH_NAMES[idx],
        target,
        collected,
        outstanding,
        paidCount,
        unpaidCount,
        totalActive: activeCount,
        collectionRate,
      };
    });
  }, [selectedYear, enrichedDues, members, clubMonthlyTarget]);

  // Full-club collection, fine, Sonali Bank ledger, and Club Expenses reconciliation
  const liveComputedHighlights = useMemo<PublicClubHighlights>(() => {
    let totalPrincipalCollected = 0;
    let totalFineCollected = 0;

    const fineByMember = new Map<
      string,
      { totalFine: number; finedMonths: Set<string>; member?: Member }
    >();
    const paymentByMember = new Map<
      string,
      { principalPaid: number; finePaid: number; paidMonths: Set<string>; member?: Member }
    >();

    enrichedDues.forEach((d) => {
      const paid = Number(d.amount_paid || 0);
      const finePaid = Number(d.fine_paid || 0);
      totalPrincipalCollected += paid;
      totalFineCollected += finePaid;

      if (paid > 0 || finePaid > 0) {
        const payEntry = paymentByMember.get(d.member_id) || {
          principalPaid: 0,
          finePaid: 0,
          paidMonths: new Set<string>(),
          member: d.member || members.find((m) => m.id === d.member_id),
        };
        payEntry.principalPaid += paid;
        payEntry.finePaid += finePaid;
        payEntry.paidMonths.add(`${d.year}-${d.month}`);
        paymentByMember.set(d.member_id, payEntry);
      }

      if (finePaid > 0) {
        const entry = fineByMember.get(d.member_id) || {
          totalFine: 0,
          finedMonths: new Set<string>(),
          member: d.member || members.find((m) => m.id === d.member_id),
        };
        entry.totalFine += finePaid;
        entry.finedMonths.add(`${d.year}-${d.month}`);
        fineByMember.set(d.member_id, entry);
      }
    });

    const topFineContributors: TopFineContributor[] = Array.from(fineByMember.entries())
      .map(([memberId, info]) => {
        const mem = info.member || members.find((m) => m.id === memberId);
        return {
          member_id: memberId,
          member_code: mem?.member_code || '—',
          full_name: mem?.full_name || 'Member',
          profile_image_url: mem?.profile_image_url || null,
          designation: mem?.designation || 'Member',
          total_fine_paid: info.totalFine,
          fined_months: info.finedMonths.size,
        };
      })
      .filter((c) => c.total_fine_paid > 0)
      .sort(
        (a, b) =>
          b.total_fine_paid - a.total_fine_paid ||
          b.fined_months - a.fined_months ||
          a.member_code.localeCompare(b.member_code)
      )
      .slice(0, 5);

    const topPaymentContributors: TopPaymentContributor[] = Array.from(paymentByMember.entries())
      .map(([memberId, info]) => {
        const mem = info.member || members.find((m) => m.id === memberId);
        return {
          member_id: memberId,
          member_code: mem?.member_code || '—',
          full_name: mem?.full_name || 'Member',
          profile_image_url: mem?.profile_image_url || null,
          designation: mem?.designation || 'Member',
          principal_paid: info.principalPaid,
          fine_paid: info.finePaid,
          total_paid: info.principalPaid + info.finePaid,
          paid_months: info.paidMonths.size,
          _isInactive: mem?.status === 'inactive',
        };
      })
      .filter((c) => !c._isInactive && c.total_paid > 0)
      .map(({ _isInactive, ...rest }) => rest)
      .sort(
        (a, b) =>
          b.total_paid - a.total_paid ||
          b.principal_paid - a.principal_paid ||
          b.paid_months - a.paid_months ||
          a.member_code.localeCompare(b.member_code)
      )
      .slice(0, 5);

    let totalBankDepositedLocal = 0;
    let totalBankInterestLocal = 0;
    let totalBankChargesLocal = 0;
    let totalBankWithdrawalsLocal = 0;

    bankDeposits.forEach((b) => {
      const amt = Number(b.amount || 0);
      const type = b.entry_type || 'deposit';
      if (type === 'interest') totalBankInterestLocal += amt;
      else if (type === 'charge') totalBankChargesLocal += amt;
      else if (type === 'withdrawal') totalBankWithdrawalsLocal += amt;
      else totalBankDepositedLocal += amt;
    });

    let totalCashExpensesLocal = 0;
    let totalBankExpensesLocal = 0;
    clubExpenses.forEach((e) => {
      const amt = Number(e.amount || 0);
      if (e.payment_source === 'bank') totalBankExpensesLocal += amt;
      else totalCashExpensesLocal += amt;
    });
    const totalClubExpensesLocal = totalCashExpensesLocal + totalBankExpensesLocal;

    let totalCashAdmissionFeesLocal = 0;
    let totalBankAdmissionFeesLocal = 0;
    memberFees.forEach((f) => {
      const amt = Number(f.amount || 0);
      if (amt <= 0) return;
      if (f.payment_destination === 'bank') totalBankAdmissionFeesLocal += amt;
      else totalCashAdmissionFeesLocal += amt;
    });
    const totalAdmissionFeesLocal = totalCashAdmissionFeesLocal + totalBankAdmissionFeesLocal;

    const projAgg = aggregateClubProjects(clubProjects);

    const totalCollected = totalPrincipalCollected + totalFineCollected;
    const netClubAvailableBalance =
      totalCollected +
      totalAdmissionFeesLocal +
      totalBankInterestLocal -
      totalBankChargesLocal -
      totalClubExpensesLocal -
      projAgg.totalProjectInvested +
      projAgg.totalProjectRevenue;
    const currentBankBalance =
      totalBankDepositedLocal +
      totalBankAdmissionFeesLocal +
      totalBankInterestLocal -
      totalBankChargesLocal -
      totalBankWithdrawalsLocal -
      totalBankExpensesLocal -
      projAgg.bankProjectCosts +
      projAgg.bankProjectSales;
    const cashInHandBalance = netClubAvailableBalance - currentBankBalance;

    const activeMembersList = members.filter((m) => m.status === 'active');
    const shareCohorts: ShareCohortMember[] = buildClubShareCohorts(members, memberFees);
    const datedPoolEvents = buildDatedPoolEvents(
      enrichedDues,
      bankDeposits,
      clubExpenses,
      memberFees
    );

    return {
      totalPrincipalCollected,
      totalFineCollected,
      totalCollected,
      totalAdmissionFees: totalAdmissionFeesLocal,
      totalCashAdmissionFees: totalCashAdmissionFeesLocal,
      totalBankAdmissionFees: totalBankAdmissionFeesLocal,
      totalActiveMembers: activeMembersList.length,
      totalActiveShares: activeMembersList.reduce((sum, m) => sum + (m.shares_count || 1), 0),
      totalBankDeposited: totalBankDepositedLocal,
      totalBankInterest: totalBankInterestLocal,
      totalBankCharges: totalBankChargesLocal,
      totalBankWithdrawals: totalBankWithdrawalsLocal,
      totalClubExpenses: totalClubExpensesLocal,
      totalCashExpenses: totalCashExpensesLocal,
      totalBankExpenses: totalBankExpensesLocal,
      totalProjectPurchaseCost: projAgg.totalPurchaseCost,
      totalProjectExtraExpenses: projAgg.totalExtraExpenses,
      totalProjectInvested: projAgg.totalProjectInvested,
      activeProjectsCapital: projAgg.activeProjectsCapital,
      totalProjectRevenue: projAgg.totalProjectRevenue,
      realizedProjectNetPL: projAgg.realizedProjectNetPL,
      totalProjectCashImpact: projAgg.totalProjectCashImpact,
      netClubAvailableBalance,
      currentBankBalance,
      cashInHandBalance,
      topFineContributors,
      topPaymentContributors,
      shareCohorts,
      datedPoolEvents,
    };
  }, [enrichedDues, members, bankDeposits, clubExpenses, clubProjects, memberFees]);

  // Cache full highlights whenever Executive/Admin or local demo mode holds full club records
  useEffect(() => {
    if (canAccessAdmin || !supabaseSyncedMembers) {
      if (
        liveComputedHighlights.totalCollected > 0 ||
        liveComputedHighlights.totalBankDeposited > 0 ||
        liveComputedHighlights.totalClubExpenses > 0 ||
        (liveComputedHighlights.totalProjectInvested || 0) > 0
      ) {
        localStorage.setItem(
          PUBLIC_HIGHLIGHTS_CACHE_KEY,
          JSON.stringify({
            ...liveComputedHighlights,
            updatedAt: new Date().toISOString(),
          })
        );
      }
    }
  }, [canAccessAdmin, supabaseSyncedMembers, liveComputedHighlights]);

  const localProjAgg = useMemo(() => aggregateClubProjects(clubProjects), [clubProjects]);

  const publicClubHighlights = useMemo<PublicClubHighlights>(() => {
    if (canAccessAdmin || !supabaseSyncedMembers) {
      return liveComputedHighlights;
    }
    const base = rpcPublicHighlights || DEFAULT_PUBLIC_HIGHLIGHTS;
    // If client loaded club_projects via public RLS while DB RPC isn't updated yet, reconcile gracefully
    if (
      clubProjects.length > 0 &&
      (base.totalProjectInvested === undefined ||
        (base.totalProjectInvested === 0 && localProjAgg.totalProjectInvested > 0))
    ) {
      const nextAvail =
        base.totalCollected +
        (base.totalAdmissionFees || 0) +
        base.totalBankInterest -
        base.totalBankCharges -
        base.totalClubExpenses -
        localProjAgg.totalProjectInvested +
        localProjAgg.totalProjectRevenue;
      const nextBank =
        base.totalBankDeposited +
        (base.totalBankAdmissionFees || 0) +
        base.totalBankInterest -
        base.totalBankCharges -
        base.totalBankWithdrawals -
        base.totalBankExpenses -
        localProjAgg.bankProjectCosts +
        localProjAgg.bankProjectSales;
      return {
        ...base,
        totalProjectPurchaseCost: localProjAgg.totalPurchaseCost,
        totalProjectExtraExpenses: localProjAgg.totalExtraExpenses,
        totalProjectInvested: localProjAgg.totalProjectInvested,
        activeProjectsCapital: localProjAgg.activeProjectsCapital,
        totalProjectRevenue: localProjAgg.totalProjectRevenue,
        realizedProjectNetPL: localProjAgg.realizedProjectNetPL,
        totalProjectCashImpact: localProjAgg.totalProjectCashImpact,
        netClubAvailableBalance: nextAvail,
        currentBankBalance: nextBank,
        cashInHandBalance: nextAvail - nextBank,
      };
    }
    return base;
  }, [canAccessAdmin, supabaseSyncedMembers, liveComputedHighlights, rpcPublicHighlights, clubProjects.length, localProjAgg]);

  const totalClubPrincipalCollected = publicClubHighlights.totalPrincipalCollected;
  const totalClubFineCollected = publicClubHighlights.totalFineCollected;
  const totalAdmissionFees = publicClubHighlights.totalAdmissionFees || 0;
  const totalClubCollected = publicClubHighlights.totalCollected;
  const totalBankDeposited = publicClubHighlights.totalBankDeposited;
  const totalBankInterest = publicClubHighlights.totalBankInterest;
  const totalBankCharges = publicClubHighlights.totalBankCharges;
  const totalBankWithdrawals = publicClubHighlights.totalBankWithdrawals;
  const totalClubExpenses = publicClubHighlights.totalClubExpenses;
  const totalCashExpenses = publicClubHighlights.totalCashExpenses;
  const totalBankExpenses = publicClubHighlights.totalBankExpenses;
  const totalProjectPurchaseCost = publicClubHighlights.totalProjectPurchaseCost || 0;
  const totalProjectExtraExpenses = publicClubHighlights.totalProjectExtraExpenses || 0;
  const totalProjectInvested = publicClubHighlights.totalProjectInvested || 0;
  const activeProjectsCapital = publicClubHighlights.activeProjectsCapital || 0;
  const totalProjectRevenue = publicClubHighlights.totalProjectRevenue || 0;
  const realizedProjectNetPL = publicClubHighlights.realizedProjectNetPL || 0;
  const totalProjectCashImpact = publicClubHighlights.totalProjectCashImpact || 0;
  const netClubAvailableBalance = publicClubHighlights.netClubAvailableBalance;
  const currentBankBalance = publicClubHighlights.currentBankBalance;
  const cashInHandBalance = publicClubHighlights.cashInHandBalance;

  const depositableFunds = Math.max(
    0,
    totalClubCollected +
      (publicClubHighlights.totalCashAdmissionFees || 0) -
      totalCashExpenses +
      totalBankWithdrawals -
      localProjAgg.cashProjectCosts +
      localProjAgg.cashProjectSales
  );
  const pendingBankDeposit = Math.max(0, cashInHandBalance);
  const bankDepositProgress =
    depositableFunds > 0
      ? Math.min(100, Math.round((totalBankDeposited / depositableFunds) * 100))
      : 0;
  // ==========================================
  // ADMIN MEMBER ACTIONS
  // ==========================================

  const addMember = async (memberData: Omit<Member, 'id' | 'created_at' | 'updated_at'>) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can add new members.' };
    }

    const codeExists = members.some(
      m => m.member_code.toUpperCase() === memberData.member_code.trim().toUpperCase()
    );
    if (codeExists) {
      return { success: false, error: `Member code ${memberData.member_code} is already assigned.` };
    }

    const client = getSupabaseClient();
    if (supabaseSyncedMembers && client) {
      try {
        const basePayload = {
          member_code: memberData.member_code.trim().toUpperCase(),
          full_name: memberData.full_name.trim(),
          father_name: memberData.father_name?.trim() || null,
          shares_count: memberData.shares_count || 1,
          phone: memberData.phone?.trim() || null,
          email: memberData.email?.trim() || null,
          designation: memberData.designation || 'Member',
          profile_image_url: memberData.profile_image_url || null,
          join_date: memberData.join_date,
          status: memberData.status,
          auth_user_id: memberData.auth_user_id || null,
          monthly_contribution: memberData.monthly_contribution || defaultDueAmount,
        };
        const extPayload = {
          ...basePayload,
          date_of_birth: memberData.date_of_birth || null,
          blood_group: memberData.blood_group || null,
          facebook_url: memberData.facebook_url || null,
        };

        let { data, error: insErr } = await client
          .from('members')
          .insert([extPayload])
          .select()
          .single();

        if (insErr && isMissingColumnError(insErr)) {
          const retry = await client.from('members').insert([basePayload]).select().single();
          data = retry.data;
          insErr = retry.error;
        }

        if (insErr) throw insErr;
        setMembers(prev => [...prev, data as Member]);
        return { success: true };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }

    const newMember: Member = {
      ...memberData,
      id: crypto.randomUUID ? crypto.randomUUID() : `m-${Date.now()}`,
      member_code: memberData.member_code.trim().toUpperCase(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setMembers(prev => [...prev, newMember]);
    return { success: true };
  };

  const updateMember = async (id: string, updates: Partial<Member>) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can edit members.' };
    }

    const client = getSupabaseClient();
    if (supabaseSyncedMembers && client) {
      try {
        let { error: updErr } = await client
          .from('members')
          .update(updates)
          .eq('id', id);

        if (updErr && isMissingColumnError(updErr)) {
          const {
            date_of_birth: _dob,
            blood_group: _bg,
            facebook_url: _fb,
            ...legacyUpdates
          } = updates;
          const retry = await client.from('members').update(legacyUpdates).eq('id', id);
          updErr = retry.error;
        }

        if (updErr) throw updErr;
        setMembers(prev => prev.map(m => (m.id === id ? { ...m, ...updates, updated_at: new Date().toISOString() } : m)));
        return { success: true };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }

    setMembers(prev => prev.map(m => (m.id === id ? { ...m, ...updates, updated_at: new Date().toISOString() } : m)));
    return { success: true };
  };

  const toggleMemberStatus = async (id: string) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can change member status.' };
    }
    const target = members.find(m => m.id === id);
    if (!target) return { success: false, error: 'Member not found' };
    const nextStatus = target.status === 'active' ? 'inactive' : 'active';
    return updateMember(id, { status: nextStatus });
  };

  const deleteMember = async (id: string) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can delete members.' };
    }

    const target = members.find(m => m.id === id);
    const hasFinancialHistory = monthlyDues.some(d => d.member_id === id);
    if (hasFinancialHistory) {
      return {
        success: false,
        error:
          'Cannot delete a member who has payment or dues history. Please deactivate the member instead to preserve historical financial records.',
      };
    }

    const client = getSupabaseClient();
    if (supabaseSyncedMembers && client) {
      try {
        const { error: delErr } = await client.from('members').delete().eq('id', id);
        if (delErr) throw delErr;
        setMembers(prev => prev.filter(m => m.id !== id));
        appendLocalAuditLog({
          action: 'DELETE',
          entity_type: 'members',
          entity_id: id,
          summary: `Deleted member ${target?.full_name || id} (${target?.member_code || 'N/A'})`,
          old_values: target ? { member_code: target.member_code, full_name: target.full_name } : null,
        });
        return { success: true };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }

    setMembers(prev => prev.filter(m => m.id !== id));
    appendLocalAuditLog({
      action: 'DELETE',
      entity_type: 'members',
      entity_id: id,
      summary: `Deleted member ${target?.full_name || id} (${target?.member_code || 'N/A'})`,
      old_values: target ? { member_code: target.member_code, full_name: target.full_name } : null,
    });
    return { success: true };
  };

  // ==========================================
  // ADMIN PAYMENT ACTIONS
  // ==========================================

  const generateMonthlyDues = async (month: number, year: number) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can generate monthly dues.' };
    }

    if (!Number.isInteger(month) || month < 1 || month > 12) {
      return { success: false, error: 'Invalid billing month (must be 1–12).' };
    }
    if (!Number.isInteger(year) || year < 2017 || year > 2100) {
      return { success: false, error: 'Invalid billing year (must be 2017–2100).' };
    }

    const periodEnd = new Date(year, month, 0);
    const periodEndIso = `${periodEnd.getFullYear()}-${String(periodEnd.getMonth() + 1).padStart(2, '0')}-${String(periodEnd.getDate()).padStart(2, '0')}`;

    const activeMembers = members.filter((m) => {
      if (m.status !== 'active') return false;
      const joinIso = String(m.join_date || '2024-04-01').slice(0, 10);
      return joinIso <= periodEndIso;
    });
    if (activeMembers.length === 0) {
      return { success: false, error: 'No eligible active members found for this billing period.' };
    }

    const existing = monthlyDues.filter(d => d.month === month && d.year === year);
    const existingIds = new Set(existing.map(d => d.member_id));
    const membersNeedingDues = activeMembers.filter(m => !existingIds.has(m.id));

    if (membersNeedingDues.length === 0) {
      return {
        success: false,
        createdCount: 0,
        existingCount: existing.length,
        error: `Monthly dues for ${MONTH_NAMES[month - 1]} ${year} already exist for all ${activeMembers.length} active members.`,
      };
    }

    const client = getSupabaseClient();
    if (supabaseSyncedMembers && client) {
      try {
        const newRecords = membersNeedingDues.map(m => ({
          member_id: m.id,
          month,
          year,
          amount_due: m.monthly_contribution || (m.shares_count || 1) * defaultDueAmount,
          amount_paid: 0,
          status: 'unpaid' as const,
          recorded_by: user?.id || null,
        }));

        const { data, error: insErr } = await client
          .from('monthly_dues')
          .insert(newRecords)
          .select();

        if (insErr) throw insErr;

        setMonthlyDues(prev => [...(data as MonthlyDue[]), ...prev]);
        return {
          success: true,
          createdCount: newRecords.length,
          existingCount: existing.length,
        };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }

    const formatted: MonthlyDue[] = membersNeedingDues.map((m, i) => ({
      id: `due-${year}-${month}-${m.id}-${i}`,
      member_id: m.id,
      month,
      year,
      amount_due: m.monthly_contribution || (m.shares_count || 1) * defaultDueAmount,
      amount_paid: 0,
      status: 'unpaid',
      recorded_by: user?.id || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));

    setMonthlyDues(prev => [...formatted, ...prev]);
    return {
      success: true,
      createdCount: formatted.length,
      existingCount: existing.length,
    };
  };

  const isMissingColumnError = (err: { message?: string; code?: string } | null | undefined) => {
    if (!err) return false;
    const msg = (err.message || '').toLowerCase();
    return (
      err.code === '42703' ||
      err.code === 'PGRST204' ||
      msg.includes('fine_due') ||
      msg.includes('fine_paid') ||
      msg.includes('fine_waived') ||
      msg.includes('notes') ||
      msg.includes('receipt_number') ||
      msg.includes('payment_method') ||
      msg.includes('recorded_by_name') ||
      msg.includes('proof_image_url') ||
      msg.includes('date_of_birth') ||
      msg.includes('blood_group') ||
      msg.includes('facebook_url') ||
      msg.includes('schema cache')
    );
  };

  const notifyMemberOfPayment = async (params: {
    targetMember: Member;
    due: MonthlyDue;
    totalPaid: number;
  }) => {
    if (params.totalPaid <= 0) return;
    const periodLabel = `${getMonthName(params.due.month)} ${params.due.year}`;
    const receiptNo =
      params.due.receipt_number ||
      buildReceiptNumber(params.targetMember.member_code, params.due.month, params.due.year, params.due.id);

    await logMemberActivity({
      actorUserId: user?.id || null,
      memberId: params.targetMember.id,
      targetMemberId: params.targetMember.id,
      memberCode: params.targetMember.member_code,
      memberName: params.targetMember.full_name,
      audience: 'member',
      eventType: 'payment_recorded',
      title: `Payment Recorded: ${periodLabel}`,
      message: `Your payment of ${formatBDT(params.totalPaid)} for ${periodLabel} has been confirmed. Receipt #${receiptNo} is ready to download.`,
      metadata: {
        dueId: params.due.id,
        month: params.due.month,
        year: params.due.year,
        amountPaid: params.due.amount_paid,
        finePaid: params.due.fine_paid || 0,
        totalPaid: params.totalPaid,
        receiptNumber: receiptNo,
        paymentMethod: params.due.payment_method || 'Cash',
      },
    });
  };

  const markAsPaid = async (
    dueId: string,
    amountPaid?: number,
    paidAt?: string,
    fineOptions?: { fineDue?: number; finePaid?: number; fineWaived?: boolean }
  ) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can record payments.' };
    }

    const targetDue = monthlyDues.find(d => d.id === dueId);
    if (!targetDue) return { success: false, error: 'Record not found.' };
    const targetMember = members.find(m => m.id === targetDue.member_id);

    const finalPaid = amountPaid !== undefined ? amountPaid : targetDue.amount_due;
    const finalPaidAt = paidAt || new Date().toISOString();

    let finalStatus: DueStatus = 'paid';
    if (finalPaid >= targetDue.amount_due && targetDue.amount_due > 0) {
      finalStatus = 'paid';
    } else if (finalPaid > 0) {
      finalStatus = 'partial';
    } else {
      finalStatus = 'unpaid';
    }

    const fineDueVal = fineOptions?.fineDue !== undefined ? fineOptions.fineDue : Number(targetDue.fine_due || 0);
    const finePaidVal = fineOptions?.finePaid !== undefined ? fineOptions.finePaid : Number(targetDue.fine_paid || 0);
    const fineWaivedVal = fineOptions?.fineWaived !== undefined ? fineOptions.fineWaived : Boolean(targetDue.fine_waived);

    const adminName = myMemberRecord?.full_name || profile?.full_name || 'Admin';
    const receiptNo =
      targetDue.receipt_number ||
      buildReceiptNumber(targetMember?.member_code || 'BND', targetDue.month, targetDue.year, targetDue.id);

    const baseUpdates = {
      amount_paid: finalPaid,
      status: finalStatus,
      paid_at: finalPaid > 0 ? finalPaidAt : null,
      recorded_by: user?.id || null,
      updated_at: new Date().toISOString(),
    };

    const extendedUpdates = {
      ...baseUpdates,
      fine_due: fineDueVal,
      fine_paid: finePaidVal,
      fine_paid_at: finePaidVal > 0 ? (targetDue.fine_paid_at || finalPaidAt) : null,
      fine_waived: fineWaivedVal,
      receipt_number: receiptNo,
      payment_method: targetDue.payment_method || 'Cash',
      recorded_by_name: adminName,
    };

    const updatedRecord: MonthlyDue = { ...targetDue, ...extendedUpdates, member: targetMember || targetDue.member };

    const client = getSupabaseClient();
    if (supabaseSyncedMembers && client) {
      try {
        let { error: updErr } = await client
          .from('monthly_dues')
          .update(extendedUpdates)
          .eq('id', dueId);

        if (updErr && isMissingColumnError(updErr)) {
          const { receipt_number: _r, payment_method: _pm, recorded_by_name: _rbn, ...compatUpdates } = extendedUpdates;
          const retry1 = await client.from('monthly_dues').update(compatUpdates).eq('id', dueId);
          updErr = retry1.error;
          if (updErr && isMissingColumnError(updErr)) {
            const retry2 = await client.from('monthly_dues').update(baseUpdates).eq('id', dueId);
            updErr = retry2.error;
          }
        }

        if (updErr) throw updErr;
        setMonthlyDues(prev => prev.map(d => (d.id === dueId ? updatedRecord : d)));
        if (targetMember && finalPaid + finePaidVal > 0) {
          await notifyMemberOfPayment({
            targetMember,
            due: updatedRecord,
            totalPaid: finalPaid + finePaidVal,
          });
        }
        return { success: true, due: updatedRecord };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }

    setMonthlyDues(prev => prev.map(d => (d.id === dueId ? updatedRecord : d)));
    if (targetMember && finalPaid + finePaidVal > 0) {
      await notifyMemberOfPayment({
        targetMember,
        due: updatedRecord,
        totalPaid: finalPaid + finePaidVal,
      });
    }
    return { success: true, due: updatedRecord };
  };

  const recordNewPayment = async (params: {
    memberId: string;
    month: number;
    year: number;
    amountPaid: number;
    amountDue?: number;
    fineDue?: number;
    finePaid?: number;
    fineWaived?: boolean;
    paidAt?: string;
    paymentMethod?: string;
    notes?: string;
    proofImageUrl?: string | null;
  }) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can record payments.' };
    }
    if (!Number.isInteger(params.month) || params.month < 1 || params.month > 12) {
      return { success: false, error: 'Invalid billing month.' };
    }
    if (!Number.isFinite(Number(params.amountPaid)) || Number(params.amountPaid) < 0) {
      return { success: false, error: 'Payment amount cannot be negative.' };
    }
    if (params.finePaid !== undefined && (!Number.isFinite(Number(params.finePaid)) || Number(params.finePaid) < 0)) {
      return { success: false, error: 'Fine amount cannot be negative.' };
    }

    const targetMember = members.find(m => m.id === params.memberId);
    if (!targetMember) {
      return { success: false, error: 'Member not found.' };
    }

    const calculatedDue = params.amountDue !== undefined ? params.amountDue : targetMember.monthly_contribution;
    const finalPaid = Number(params.amountPaid);

    let status: DueStatus = 'unpaid';
    if (finalPaid >= calculatedDue && calculatedDue > 0) {
      status = 'paid';
    } else if (finalPaid > 0) {
      status = 'partial';
    } else {
      status = 'unpaid';
    }

    const finalPaidAt = finalPaid > 0 ? (params.paidAt || new Date().toISOString()) : null;
    const fineDueVal = Number(params.fineDue || 0);
    const finePaidVal = Number(params.finePaid || 0);
    const fineWaivedVal = Boolean(params.fineWaived);
    const finePaidAtVal = finePaidVal > 0 ? (params.paidAt || new Date().toISOString()) : null;
    const adminName = myMemberRecord?.full_name || profile?.full_name || 'Admin';
    const methodLabel = params.paymentMethod || (params.notes?.split(' - ')[0]) || 'Cash';
    const existingDue = monthlyDues.find(
      d => d.member_id === params.memberId && d.month === params.month && d.year === params.year
    );
    const receiptNo =
      existingDue?.receipt_number ||
      buildReceiptNumber(targetMember.member_code, params.month, params.year);
    const cleanProofUrl =
      params.proofImageUrl !== undefined
        ? sanitizeProofImageUrl(params.proofImageUrl)
        : existingDue?.proof_image_url || null;
    const dueProofKey = `due:${params.memberId}:${params.year}:${params.month}`;

    const client = getSupabaseClient();
    if (supabaseSyncedMembers && client) {
      try {
        const basePayload = {
          member_id: params.memberId,
          month: params.month,
          year: params.year,
          amount_due: calculatedDue,
          amount_paid: finalPaid,
          status,
          paid_at: finalPaidAt,
          recorded_by: user?.id || null,
        };

        const compatPayload = {
          ...basePayload,
          fine_due: fineDueVal,
          fine_paid: finePaidVal,
          fine_paid_at: finePaidAtVal,
          fine_waived: fineWaivedVal,
          notes: params.notes || null,
        };

        const fullPayloadNoProof = {
          ...compatPayload,
          receipt_number: receiptNo,
          payment_method: methodLabel,
          recorded_by_name: adminName,
        };

        const fullPayload = {
          ...fullPayloadNoProof,
          proof_image_url: cleanProofUrl,
        };

        let { data, error: upsertErr } = await client
          .from('monthly_dues')
          .upsert(fullPayload, { onConflict: 'member_id,month,year' })
          .select()
          .single();

        if (upsertErr && isMissingColumnError(upsertErr)) {
          const retryNoProof = await client
            .from('monthly_dues')
            .upsert(fullPayloadNoProof, { onConflict: 'member_id,month,year' })
            .select()
            .single();
          data = retryNoProof.data;
          upsertErr = retryNoProof.error;
        }

        if (upsertErr && isMissingColumnError(upsertErr)) {
          const retryCompat = await client
            .from('monthly_dues')
            .upsert(compatPayload, { onConflict: 'member_id,month,year' })
            .select()
            .single();
          data = retryCompat.data;
          upsertErr = retryCompat.error;

          if (upsertErr && isMissingColumnError(upsertErr)) {
            const retryCols = await client
              .from('monthly_dues')
              .upsert(basePayload, { onConflict: 'member_id,month,year' })
              .select()
              .single();
            data = retryCols.data;
            upsertErr = retryCols.error;
          }
        }

        // Retry with recorded_by = null if profiles FK has not been created yet
        if (upsertErr && upsertErr.message.toLowerCase().includes('recorded_by')) {
          const retryFk = await client
            .from('monthly_dues')
            .upsert({ ...basePayload, recorded_by: null }, { onConflict: 'member_id,month,year' })
            .select()
            .single();
          data = retryFk.data;
          upsertErr = retryFk.error;
        }

        if (upsertErr) throw upsertErr;

        setProofLinksMap(writeProofLinkInStorage(dueProofKey, cleanProofUrl));

        const updated: MonthlyDue = {
          ...(data as MonthlyDue),
          fine_due: (data as MonthlyDue).fine_due ?? fineDueVal,
          fine_paid: (data as MonthlyDue).fine_paid ?? finePaidVal,
          fine_paid_at: (data as MonthlyDue).fine_paid_at ?? finePaidAtVal,
          fine_waived: (data as MonthlyDue).fine_waived ?? fineWaivedVal,
          notes: (data as MonthlyDue).notes ?? params.notes ?? null,
          receipt_number: (data as MonthlyDue).receipt_number ?? receiptNo,
          payment_method: (data as MonthlyDue).payment_method ?? methodLabel,
          recorded_by_name: (data as MonthlyDue).recorded_by_name ?? adminName,
          proof_image_url: (data as MonthlyDue).proof_image_url ?? cleanProofUrl,
          member: targetMember,
        };
        setMonthlyDues(prev => {
          const idx = prev.findIndex(d => d.member_id === params.memberId && d.month === params.month && d.year === params.year);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = updated;
            return next;
          }
          return [updated, ...prev];
        });

        if (finalPaid + finePaidVal > 0) {
          await notifyMemberOfPayment({
            targetMember,
            due: updated,
            totalPaid: finalPaid + finePaidVal,
          });
        }

        appendLocalAuditLog({
          action: existingDue ? 'UPDATE' : 'INSERT',
          entity_type: 'monthly_dues',
          entity_id: updated.id,
          summary: `Recorded payment for ${targetMember.full_name} (${params.month}/${params.year}): ৳${finalPaid + finePaidVal}`,
          new_values: { member_code: targetMember.member_code, month: params.month, year: params.year, amount_paid: finalPaid, fine_paid: finePaidVal, status },
        });

        return { success: true, due: updated };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }

    setProofLinksMap(writeProofLinkInStorage(dueProofKey, cleanProofUrl));

    const existingIdx = monthlyDues.findIndex(
      d => d.member_id === params.memberId && d.month === params.month && d.year === params.year
    );

    let savedLocalDue: MonthlyDue;
    if (existingIdx >= 0) {
      savedLocalDue = {
        ...monthlyDues[existingIdx],
        amount_due: calculatedDue,
        amount_paid: finalPaid,
        fine_due: fineDueVal,
        fine_paid: finePaidVal,
        fine_paid_at: finePaidAtVal,
        fine_waived: fineWaivedVal,
        notes: params.notes || monthlyDues[existingIdx].notes || null,
        receipt_number: receiptNo,
        payment_method: methodLabel,
        recorded_by_name: adminName,
        proof_image_url: cleanProofUrl,
        status,
        paid_at: finalPaidAt,
        updated_at: new Date().toISOString(),
        member: targetMember,
      };
      setMonthlyDues(prev => {
        const next = [...prev];
        next[existingIdx] = savedLocalDue;
        return next;
      });
    } else {
      savedLocalDue = {
        id: `due-${params.year}-${params.month}-${params.memberId}-${Date.now()}`,
        member_id: params.memberId,
        month: params.month,
        year: params.year,
        amount_due: calculatedDue,
        amount_paid: finalPaid,
        fine_due: fineDueVal,
        fine_paid: finePaidVal,
        fine_paid_at: finePaidAtVal,
        fine_waived: fineWaivedVal,
        notes: params.notes || null,
        receipt_number: receiptNo,
        payment_method: methodLabel,
        recorded_by_name: adminName,
        proof_image_url: cleanProofUrl,
        status,
        paid_at: finalPaidAt,
        recorded_by: user?.id || 'admin',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        member: targetMember,
      };
      setMonthlyDues(prev => [savedLocalDue, ...prev]);
    }

    if (finalPaid + finePaidVal > 0) {
      await notifyMemberOfPayment({
        targetMember,
        due: savedLocalDue,
        totalPaid: finalPaid + finePaidVal,
      });
    }
    return { success: true, due: savedLocalDue };
  };

  const updateDueRecord = async (
    dueId: string,
    updates: {
      member_id?: string;
      month?: number;
      year?: number;
      amount_paid: number;
      amount_due?: number;
      paid_at?: string | null;
      fine_due?: number;
      fine_paid?: number;
      fine_paid_at?: string | null;
      fine_waived?: boolean;
      payment_method?: string | null;
      notes?: string | null;
      proof_image_url?: string | null;
    }
  ) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can modify financial records.' };
    }

    const target = monthlyDues.find(d => d.id === dueId);
    if (!target) return { success: false, error: 'Record not found.' };

    const nextMemberId = updates.member_id || target.member_id;
    const nextMonth = updates.month !== undefined ? updates.month : target.month;
    const nextYear = updates.year !== undefined ? updates.year : target.year;
    const keyChanged =
      nextMemberId !== target.member_id ||
      nextMonth !== target.month ||
      nextYear !== target.year;

    const dueAmount = updates.amount_due !== undefined ? updates.amount_due : target.amount_due;
    const paidAmount = updates.amount_paid;

    let status: DueStatus = 'unpaid';
    if (paidAmount >= dueAmount && dueAmount > 0) {
      status = 'paid';
    } else if (paidAmount > 0) {
      status = 'partial';
    } else {
      status = 'unpaid';
    }

    const cleanProofUrl =
      updates.proof_image_url !== undefined
        ? sanitizeProofImageUrl(updates.proof_image_url)
        : target.proof_image_url || proofLinksMap[`due:${target.member_id}:${target.year}:${target.month}`] || null;
    const dueProofKey = `due:${nextMemberId}:${nextYear}:${nextMonth}`;

    const basePayload = {
      member_id: nextMemberId,
      month: nextMonth,
      year: nextYear,
      amount_due: dueAmount,
      amount_paid: paidAmount,
      status,
      paid_at: updates.paid_at !== undefined ? updates.paid_at : (paidAmount > 0 ? (target.paid_at || new Date().toISOString()) : null),
      recorded_by: user?.id || null,
      updated_at: new Date().toISOString(),
    };

    const fullPayloadNoProof = {
      ...basePayload,
      fine_due: updates.fine_due !== undefined ? updates.fine_due : Number(target.fine_due || 0),
      fine_paid: updates.fine_paid !== undefined ? updates.fine_paid : Number(target.fine_paid || 0),
      fine_paid_at: updates.fine_paid_at !== undefined ? updates.fine_paid_at : (target.fine_paid_at || null),
      fine_waived: updates.fine_waived !== undefined ? updates.fine_waived : Boolean(target.fine_waived),
      payment_method: updates.payment_method !== undefined ? updates.payment_method : (target.payment_method || null),
      notes: updates.notes !== undefined ? updates.notes : (target.notes || null),
    };

    const fullPayload = {
      ...fullPayloadNoProof,
      proof_image_url: cleanProofUrl,
    };

    const conflicting = keyChanged
      ? monthlyDues.find(
          d =>
            d.id !== dueId &&
            d.member_id === nextMemberId &&
            d.month === nextMonth &&
            d.year === nextYear
        )
      : undefined;

    const client = getSupabaseClient();
    if (supabaseSyncedMembers && client) {
      try {
        if (conflicting) {
          // Move/merge onto the existing (member_id, month, year) row and remove the wrong entry
          let { data: mergedData, error: mergeErr } = await client
            .from('monthly_dues')
            .update(fullPayload)
            .eq('id', conflicting.id)
            .select()
            .single();

          if (mergeErr && isMissingColumnError(mergeErr)) {
            const retryNoProof = await client
              .from('monthly_dues')
              .update(fullPayloadNoProof)
              .eq('id', conflicting.id)
              .select()
              .single();
            mergedData = retryNoProof.data;
            mergeErr = retryNoProof.error;
          }

          if (mergeErr && isMissingColumnError(mergeErr)) {
            const retry = await client
              .from('monthly_dues')
              .update(basePayload)
              .eq('id', conflicting.id)
              .select()
              .single();
            mergedData = retry.data;
            mergeErr = retry.error;
          }
          if (mergeErr) throw mergeErr;

          const { error: delErr } = await client.from('monthly_dues').delete().eq('id', dueId);
          if (delErr) throw delErr;

          setProofLinksMap(writeProofLinkInStorage(dueProofKey, cleanProofUrl));

          setMonthlyDues(prev =>
            prev
              .filter(d => d.id !== dueId)
              .map(d => (d.id === conflicting.id ? { ...(mergedData as MonthlyDue), ...fullPayload } : d))
          );

          const paidTotal = Number(paidAmount || 0) + Number(fullPayload.fine_paid || 0);
          const prevPaidTotal = Number(target.amount_paid || 0) + Number(target.fine_paid || 0);
          const targetMember = members.find(m => m.id === nextMemberId);
          if (targetMember && paidTotal > 0 && paidTotal > prevPaidTotal) {
            await notifyMemberOfPayment({
              targetMember,
              due: { ...(mergedData as MonthlyDue), ...fullPayload },
              totalPaid: paidTotal,
            });
          }
          return { success: true };
        }

        let { error: updErr } = await client
          .from('monthly_dues')
          .update(fullPayload)
          .eq('id', dueId);

        if (updErr && isMissingColumnError(updErr)) {
          const retryNoProof = await client
            .from('monthly_dues')
            .update(fullPayloadNoProof)
            .eq('id', dueId);
          updErr = retryNoProof.error;
        }

        if (updErr && isMissingColumnError(updErr)) {
          const retry = await client
            .from('monthly_dues')
            .update(basePayload)
            .eq('id', dueId);
          updErr = retry.error;
        }

        if (updErr) throw updErr;
        setProofLinksMap(writeProofLinkInStorage(dueProofKey, cleanProofUrl));

        const nextDue: MonthlyDue = { ...target, ...fullPayload };
        setMonthlyDues(prev => prev.map(d => (d.id === dueId ? nextDue : d)));

        const paidTotal = Number(paidAmount || 0) + Number(fullPayload.fine_paid || 0);
        const prevPaidTotal = Number(target.amount_paid || 0) + Number(target.fine_paid || 0);
        const targetMember = members.find(m => m.id === nextMemberId);
        if (targetMember && paidTotal > 0 && paidTotal > prevPaidTotal) {
          await notifyMemberOfPayment({
            targetMember,
            due: nextDue,
            totalPaid: paidTotal,
          });
        }
        return { success: true };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }

    setProofLinksMap(writeProofLinkInStorage(dueProofKey, cleanProofUrl));

    const nextLocalDue: MonthlyDue = { ...target, ...fullPayload };
    if (conflicting) {
      setMonthlyDues(prev =>
        prev
          .filter(d => d.id !== dueId)
          .map(d => (d.id === conflicting.id ? nextLocalDue : d))
      );
    } else {
      setMonthlyDues(prev => prev.map(d => (d.id === dueId ? nextLocalDue : d)));
    }

    const paidTotal = Number(paidAmount || 0) + Number(fullPayload.fine_paid || 0);
    const prevPaidTotal = Number(target.amount_paid || 0) + Number(target.fine_paid || 0);
    const targetMember = members.find(m => m.id === nextMemberId);
    if (targetMember && paidTotal > 0 && paidTotal > prevPaidTotal) {
      await notifyMemberOfPayment({
        targetMember,
        due: nextLocalDue,
        totalPaid: paidTotal,
      });
    }
    return { success: true };
  };

  const recordFinePayment = async (params: {
    memberId: string;
    month: number;
    year: number;
    fineDue: number;
    finePaid: number;
    clearPrincipal?: boolean;
    principalPaid?: number;
    waiveFine?: boolean;
    paidAt?: string;
    paymentMethod?: string;
    notes?: string;
  }) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can record fine payments.' };
    }

    const targetMember = members.find(m => m.id === params.memberId);
    if (!targetMember) {
      return { success: false, error: 'Member not found.' };
    }

    const existing = monthlyDues.find(
      d => d.member_id === params.memberId && d.month === params.month && d.year === params.year
    );

    const amountDue = existing?.amount_due ?? targetMember.monthly_contribution;
    const timestamp = params.paidAt || new Date().toISOString();

    let nextAmountPaid = existing?.amount_paid ?? 0;
    if (params.clearPrincipal) {
      nextAmountPaid = amountDue;
    } else if (params.principalPaid !== undefined) {
      nextAmountPaid = params.principalPaid;
    }

    const nextFineDue = params.waiveFine ? 0 : Math.max(Number(params.fineDue || 0), Number(params.finePaid || 0));
    const nextFinePaid = params.waiveFine ? 0 : Number(params.finePaid || 0);

    return recordNewPayment({
      memberId: params.memberId,
      month: params.month,
      year: params.year,
      amountDue,
      amountPaid: nextAmountPaid,
      fineDue: nextFineDue,
      finePaid: nextFinePaid,
      fineWaived: Boolean(params.waiveFine),
      paidAt: timestamp,
      paymentMethod: params.paymentMethod || existing?.payment_method || 'Cash',
      notes: params.notes,
    });
  };

  const waiveMemberFine = async (
    dueId: string,
    fallback?: { memberId: string; month: number; year: number }
  ) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can waive fines.' };
    }
    const target = monthlyDues.find(d => d.id === dueId);
    if (!target) {
      if (fallback) {
        return recordFinePayment({
          memberId: fallback.memberId,
          month: fallback.month,
          year: fallback.year,
          fineDue: 0,
          finePaid: 0,
          waiveFine: true,
          clearPrincipal: false,
          notes: 'জরিমানা মওকুফ',
        });
      }
      return { success: false, error: 'Record not found.' };
    }
    return updateDueRecord(dueId, {
      amount_paid: target.amount_paid,
      amount_due: target.amount_due,
      fine_due: Number(target.fine_paid || 0),
      fine_waived: true,
    });
  };

  const deleteDueRecord = async (dueId: string) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can delete financial records.' };
    }

    const target = monthlyDues.find(d => d.id === dueId);
    const client = getSupabaseClient();
    if (supabaseSyncedMembers && client) {
      try {
        const { error: delErr } = await client.from('monthly_dues').delete().eq('id', dueId);
        if (delErr) throw delErr;
        setMonthlyDues(prev => prev.filter(d => d.id !== dueId));
        appendLocalAuditLog({
          action: 'DELETE',
          entity_type: 'monthly_dues',
          entity_id: dueId,
          summary: `Deleted due record (${target?.month}/${target?.year})`,
          old_values: target ? { member_id: target.member_id, amount_paid: target.amount_paid, fine_paid: target.fine_paid } : null,
        });
        return { success: true };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }

    setMonthlyDues(prev => prev.filter(d => d.id !== dueId));
    appendLocalAuditLog({
      action: 'DELETE',
      entity_type: 'monthly_dues',
      entity_id: dueId,
      summary: `Deleted due record (${target?.month}/${target?.year})`,
      old_values: target ? { member_id: target.member_id, amount_paid: target.amount_paid, fine_paid: target.fine_paid } : null,
    });
    return { success: true };
  };

  // ==========================================
  // ADMIN BANK LEDGER ACTIONS (Sonali Bank PLC)
  // ==========================================

  const isMissingBankTableError = (err: { message?: string; code?: string } | null | undefined) => {
    if (!err) return false;
    const msg = (err.message || '').toLowerCase();
    return (
      err.code === '42P01' ||
      err.code === 'PGRST205' ||
      msg.includes('bank_deposits') ||
      msg.includes('schema cache')
    );
  };

  const isMissingEntryTypeColumnError = (err: { message?: string; code?: string } | null | undefined) => {
    if (!err) return false;
    const msg = (err.message || '').toLowerCase();
    return err.code === '42703' || err.code === 'PGRST204' || msg.includes('entry_type');
  };

  const isMissingProofImageColumnError = (err: { message?: string; code?: string } | null | undefined) => {
    if (!err) return false;
    const msg = (err.message || '').toLowerCase();
    return err.code === '42703' || err.code === 'PGRST204' || msg.includes('proof_image_url') || msg.includes('schema cache');
  };

  const isMissingExpenseTableError = (err: { message?: string; code?: string } | null | undefined) => {
    if (!err) return false;
    const msg = (err.message || '').toLowerCase();
    return (
      err.code === '42P01' ||
      err.code === 'PGRST205' ||
      msg.includes('club_expenses') ||
      msg.includes('schema cache')
    );
  };

  const persistLocalBankExtras = (list: BankDeposit[]) => {
    const extras = list.filter((item) => item.id.startsWith('bank-extra-'));
    localStorage.setItem(BANK_LOCAL_EXTRAS_KEY, JSON.stringify(extras));
  };

  const addBankDeposit = async (params: {
    amount: number;
    deposited_at: string;
    entry_type?: BankEntryType;
    reference_no?: string;
    notes?: string;
    proof_image_url?: string | null;
  }) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can record bank entries.' };
    }
    const cleanAmount = Number(params.amount);
    if (!cleanAmount || cleanAmount <= 0) {
      return { success: false, error: 'Please enter a valid amount greater than ৳0.' };
    }

    const entryType: BankEntryType = params.entry_type || 'deposit';
    const cleanProofUrl = sanitizeProofImageUrl(params.proof_image_url);
    const payloadWithoutProof = {
      bank_name: 'Sonali Bank PLC',
      branch_name: 'Bhedarganj Branch, Shariatpur',
      account_number: '2102201027292',
      account_name: 'jafor saikot dhali tanvir khan',
      entry_type: entryType,
      amount: cleanAmount,
      deposited_at: params.deposited_at || new Date().toISOString().substring(0, 10),
      reference_no: params.reference_no?.trim() || null,
      notes: params.notes?.trim() || null,
      recorded_by: user?.id || null,
    };
    const basePayload = {
      ...payloadWithoutProof,
      proof_image_url: cleanProofUrl,
    };

    const client = getSupabaseClient();
    if (supabaseSyncedMembers && client) {
      try {
        let { data, error: insErr } = await client
          .from('bank_deposits')
          .insert([basePayload])
          .select()
          .single();

        if (insErr && insErr.message.toLowerCase().includes('recorded_by')) {
          const retry = await client
            .from('bank_deposits')
            .insert([{ ...basePayload, recorded_by: null }])
            .select()
            .single();
          data = retry.data;
          insErr = retry.error;
        }

        // Backward-compatibility if DB hasn't added proof_image_url column yet
        if (insErr && isMissingProofImageColumnError(insErr) && !isMissingEntryTypeColumnError(insErr)) {
          const retryNoProof = await client
            .from('bank_deposits')
            .insert([payloadWithoutProof])
            .select()
            .single();
          data = retryNoProof.data;
          insErr = retryNoProof.error;
        }

        // Backward-compatibility if DB hasn't added entry_type column yet
        if (insErr && isMissingEntryTypeColumnError(insErr)) {
          if (entryType === 'deposit') {
            const { entry_type: _omit, ...legacyPayload } = payloadWithoutProof;
            const legacyRetry = await client
              .from('bank_deposits')
              .insert([legacyPayload])
              .select()
              .single();
            if (!legacyRetry.error && legacyRetry.data) {
              setSupabaseBankAvailable(true);
              const created: BankDeposit = {
                ...(legacyRetry.data as BankDeposit),
                entry_type: 'deposit',
                amount: Number((legacyRetry.data as BankDeposit).amount || cleanAmount),
                proof_image_url: (legacyRetry.data as BankDeposit).proof_image_url || cleanProofUrl,
              };
              if (cleanProofUrl) {
                setProofLinksMap(writeProofLinkInStorage(`bank:${created.id}`, cleanProofUrl));
              }
              setBankDeposits((prev) => [created, ...prev]);
              return { success: true };
            }
          } else {
            // Save non-deposit bank adjustments (interest/charge/withdrawal) locally until migration runs
            const localExtra: BankDeposit = {
              ...basePayload,
              id: `bank-extra-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            };
            if (cleanProofUrl) {
              setProofLinksMap(writeProofLinkInStorage(`bank:${localExtra.id}`, cleanProofUrl));
            }
            setBankDeposits((prev) => {
              const next = [localExtra, ...prev];
              persistLocalBankExtras(next);
              return next;
            });
            return { success: true };
          }
        }

        if (insErr) {
          if (isMissingBankTableError(insErr)) {
            setSupabaseBankAvailable(false);
          } else {
            throw insErr;
          }
        } else if (data) {
          setSupabaseBankAvailable(true);
          const created: BankDeposit = {
            ...(data as BankDeposit),
            entry_type: ((data as BankDeposit).entry_type || entryType) as BankEntryType,
            amount: Number((data as BankDeposit).amount || cleanAmount),
            proof_image_url: (data as BankDeposit).proof_image_url ?? cleanProofUrl,
          };
          if (cleanProofUrl) {
            setProofLinksMap(writeProofLinkInStorage(`bank:${created.id}`, cleanProofUrl));
          }
          setBankDeposits((prev) => [created, ...prev]);
          return { success: true };
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }

    const localDeposit: BankDeposit = {
      ...basePayload,
      id: `bank-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    if (cleanProofUrl) {
      setProofLinksMap(writeProofLinkInStorage(`bank:${localDeposit.id}`, cleanProofUrl));
    }
    setBankDeposits((prev) => [localDeposit, ...prev]);
    return { success: true };
  };

  const updateBankDeposit = async (
    id: string,
    updates: {
      amount: number;
      deposited_at: string;
      entry_type?: BankEntryType;
      reference_no?: string | null;
      notes?: string | null;
      proof_image_url?: string | null;
    }
  ) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can edit bank ledger entries.' };
    }
    const cleanAmount = Number(updates.amount);
    if (!cleanAmount || cleanAmount <= 0) {
      return { success: false, error: 'Amount must be greater than ৳0.' };
    }

    const existing = bankDeposits.find((d) => d.id === id);
    const nextType: BankEntryType = updates.entry_type || existing?.entry_type || 'deposit';
    const cleanProofUrl =
      updates.proof_image_url !== undefined
        ? sanitizeProofImageUrl(updates.proof_image_url)
        : existing?.proof_image_url || proofLinksMap[`bank:${id}`] || null;

    const payloadWithoutProof = {
      entry_type: nextType,
      amount: cleanAmount,
      deposited_at: updates.deposited_at,
      reference_no: updates.reference_no?.trim() || null,
      notes: updates.notes?.trim() || null,
      updated_at: new Date().toISOString(),
    };
    const payload = {
      ...payloadWithoutProof,
      proof_image_url: cleanProofUrl,
    };

    const isLocalExtra = id.startsWith('bank-extra-');
    const client = getSupabaseClient();
    if (!isLocalExtra && supabaseSyncedMembers && supabaseBankAvailable && client) {
      try {
        let { error: updErr } = await client
          .from('bank_deposits')
          .update(payload)
          .eq('id', id);

        if (updErr && isMissingProofImageColumnError(updErr) && !isMissingEntryTypeColumnError(updErr)) {
          const retryNoProof = await client
            .from('bank_deposits')
            .update(payloadWithoutProof)
            .eq('id', id);
          updErr = retryNoProof.error;
        }

        if (updErr && isMissingEntryTypeColumnError(updErr)) {
          const { entry_type: _omit, ...legacyPayload } = payloadWithoutProof;
          const retry = await client.from('bank_deposits').update(legacyPayload).eq('id', id);
          updErr = retry.error;
        }
        if (updErr) throw updErr;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }

    setProofLinksMap(writeProofLinkInStorage(`bank:${id}`, cleanProofUrl));

    setBankDeposits((prev) => {
      const next = prev.map((d) => (d.id === id ? { ...d, ...payload } : d));
      if (isLocalExtra) persistLocalBankExtras(next);
      return next;
    });
    return { success: true };
  };

  const deleteBankDeposit = async (id: string) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can delete bank entries.' };
    }

    const isLocalExtra = id.startsWith('bank-extra-');
    const client = getSupabaseClient();
    if (!isLocalExtra && supabaseSyncedMembers && supabaseBankAvailable && client) {
      try {
        const { error: delErr } = await client
          .from('bank_deposits')
          .delete()
          .eq('id', id);
        if (delErr) throw delErr;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }

    setProofLinksMap(writeProofLinkInStorage(`bank:${id}`, null));

    setBankDeposits((prev) => {
      const next = prev.filter((d) => d.id !== id);
      if (isLocalExtra) persistLocalBankExtras(next);
      return next;
    });
    return { success: true };
  };

  // ==========================================
  // ADMIN CLUB EXPENSES ACTIONS
  // ==========================================

  const addClubExpense = async (params: {
    title: string;
    category: ExpenseCategory;
    amount: number;
    expense_date: string;
    payment_source: ExpensePaymentSource;
    reference_no?: string;
    notes?: string;
  }) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can record club expenses.' };
    }
    const cleanAmount = Number(params.amount);
    if (!params.title.trim()) {
      return { success: false, error: 'Please enter an expense title or description.' };
    }
    if (!cleanAmount || cleanAmount <= 0) {
      return { success: false, error: 'Please enter a valid expense amount greater than ৳0.' };
    }

    const basePayload = {
      title: params.title.trim(),
      category: params.category || 'operational',
      amount: cleanAmount,
      expense_date: params.expense_date || new Date().toISOString().substring(0, 10),
      payment_source: params.payment_source || 'cash',
      reference_no: params.reference_no?.trim() || null,
      notes: params.notes?.trim() || null,
      recorded_by: user?.id || null,
    };

    const client = getSupabaseClient();
    if (supabaseSyncedMembers && client) {
      try {
        let { data, error: insErr } = await client
          .from('club_expenses')
          .insert([basePayload])
          .select()
          .single();

        if (insErr && insErr.message.toLowerCase().includes('recorded_by')) {
          const retry = await client
            .from('club_expenses')
            .insert([{ ...basePayload, recorded_by: null }])
            .select()
            .single();
          data = retry.data;
          insErr = retry.error;
        }

        if (insErr) {
          if (isMissingExpenseTableError(insErr)) {
            setSupabaseExpensesAvailable(false);
          } else {
            throw insErr;
          }
        } else if (data) {
          setSupabaseExpensesAvailable(true);
          const created: ClubExpense = {
            ...(data as ClubExpense),
            amount: Number((data as ClubExpense).amount || cleanAmount),
          };
          setClubExpenses((prev) => [created, ...prev]);
          return { success: true };
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }

    const localExpense: ClubExpense = {
      ...basePayload,
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setClubExpenses((prev) => [localExpense, ...prev]);
    return { success: true };
  };

  const updateClubExpense = async (
    id: string,
    updates: {
      title: string;
      category: ExpenseCategory;
      amount: number;
      expense_date: string;
      payment_source: ExpensePaymentSource;
      reference_no?: string | null;
      notes?: string | null;
    }
  ) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can edit club expenses.' };
    }
    const cleanAmount = Number(updates.amount);
    if (!updates.title.trim() || !cleanAmount || cleanAmount <= 0) {
      return { success: false, error: 'Valid expense title and positive amount are required.' };
    }

    const payload = {
      title: updates.title.trim(),
      category: updates.category,
      amount: cleanAmount,
      expense_date: updates.expense_date,
      payment_source: updates.payment_source,
      reference_no: updates.reference_no?.trim() || null,
      notes: updates.notes?.trim() || null,
      updated_at: new Date().toISOString(),
    };

    const client = getSupabaseClient();
    if (supabaseSyncedMembers && supabaseExpensesAvailable && client) {
      try {
        const { error: updErr } = await client
          .from('club_expenses')
          .update(payload)
          .eq('id', id);
        if (updErr) throw updErr;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }

    setClubExpenses((prev) =>
      prev.map((e) => (e.id === id ? { ...e, ...payload } : e))
    );
    return { success: true };
  };

  const deleteClubExpense = async (id: string) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can delete club expenses.' };
    }

    const client = getSupabaseClient();
    if (supabaseSyncedMembers && supabaseExpensesAvailable && client) {
      try {
        const { error: delErr } = await client
          .from('club_expenses')
          .delete()
          .eq('id', id);
        if (delErr) throw delErr;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }

    setClubExpenses((prev) => prev.filter((e) => e.id !== id));
    return { success: true };
  };

  // ==========================================
  // ADMIN MEMBER ADMISSION & SHARE-INCREASE FEES (৳250 EQUAL-SPLIT PROFIT)
  // ==========================================

  const addMemberFee = async (params: {
    member_id?: string | null;
    member_code?: string | null;
    member_name?: string | null;
    fee_type: MemberFeeType;
    shares_added: number;
    amount: number;
    fee_date: string;
    payment_destination: ExpensePaymentSource;
    notes?: string | null;
  }) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can record member fees.' };
    }
    const cleanAmount = Math.max(0, Number(params.amount || 0));
    const cleanShares = Math.max(1, Math.round(Number(params.shares_added || 1)));
    if (cleanAmount <= 0 && params.fee_type !== 'share_increase') {
      return { success: false, error: 'Fee amount must be greater than ৳0.' };
    }

    const client = getSupabaseClient();
    const record: MemberFeeEntry = {
      id:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `fee-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      member_id: params.member_id || null,
      member_code: params.member_code || null,
      member_name: params.member_name || null,
      fee_type: params.fee_type,
      shares_added: cleanShares,
      amount: cleanAmount,
      fee_date: (params.fee_date || new Date().toISOString().slice(0, 10)).slice(0, 10),
      payment_destination: params.payment_destination || 'cash',
      notes: params.notes?.trim() || null,
      recorded_by: user?.id || null,
      created_at: new Date().toISOString(),
    };

    if (supabaseSyncedMembers && supabaseMemberFeesAvailable && client) {
      try {
        const { data, error: insErr } = await client
          .from('member_fees')
          .insert({
            member_id: record.member_id,
            member_code: record.member_code,
            member_name: record.member_name,
            fee_type: record.fee_type,
            shares_added: record.shares_added,
            amount: record.amount,
            fee_date: record.fee_date,
            payment_destination: record.payment_destination,
            notes: record.notes,
            recorded_by: record.recorded_by,
          })
          .select('*')
          .single();
        if (insErr) throw insErr;
        const saved: MemberFeeEntry = {
          ...(data as MemberFeeEntry),
          amount: Number((data as MemberFeeEntry).amount || 0),
          shares_added: Math.max(1, Number((data as MemberFeeEntry).shares_added || 1)),
        };
        setMemberFees((prev) => [saved, ...prev]);
        return { success: true, fee: saved };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        // Gracefully persist locally if table hasn't been migrated yet
        if (msg.toLowerCase().includes('member_fees') || msg.toLowerCase().includes('does not exist')) {
          setMemberFees((prev) => [record, ...prev]);
          return { success: true, fee: record };
        }
        return { success: false, error: msg };
      }
    }

    setMemberFees((prev) => [record, ...prev]);
    return { success: true, fee: record };
  };

  const deleteMemberFee = async (id: string) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can delete member fees.' };
    }
    const client = getSupabaseClient();
    if (supabaseSyncedMembers && supabaseMemberFeesAvailable && client) {
      try {
        const { error: delErr } = await client.from('member_fees').delete().eq('id', id);
        if (delErr) throw delErr;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }
    setMemberFees((prev) => prev.filter((f) => f.id !== id));
    return { success: true };
  };

  // ==========================================
  // ADMIN CLUB PROJECTS & INVESTMENTS ACTIONS
  // ==========================================

  const addClubProject = async (params: {
    name: string;
    category: ProjectCategory;
    description: string;
    image_url?: string | null;
    purchase_date: string;
    purchase_price: number;
    quantity_label?: string | null;
    funding_source: ExpensePaymentSource;
    return_destination?: ExpensePaymentSource | null;
    project_expenses?: ProjectExpenseItem[];
    status?: ProjectStatus;
    sale_date?: string | null;
    sale_amount?: number;
    notes?: string | null;
  }) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can create club projects.' };
    }
    const cleanName = params.name.trim();
    const cleanPurchasePrice = Math.max(0, Number(params.purchase_price || 0));
    const cleanSaleAmount = Math.max(0, Number(params.sale_amount || 0));
    if (!cleanName) {
      return { success: false, error: 'Please enter a project or asset name.' };
    }
    if (cleanPurchasePrice <= 0) {
      return { success: false, error: 'Purchase price must be greater than ৳0.' };
    }

    const cleanImageUrl = sanitizeProofImageUrl(params.image_url) || (
      params.image_url && params.image_url.trim().startsWith('data:image/')
        ? params.image_url.trim()
        : null
    );
    const cleanExpenses = normalizeProjectExpenses(params.project_expenses || []);
    const basePayload = {
      name: cleanName,
      category: params.category || 'livestock',
      description: (params.description || '').trim(),
      image_url: cleanImageUrl,
      purchase_date: params.purchase_date || new Date().toISOString().substring(0, 10),
      purchase_price: cleanPurchasePrice,
      quantity_label: params.quantity_label?.trim() || null,
      funding_source: params.funding_source || 'cash',
      return_destination: params.return_destination || params.funding_source || 'cash',
      project_expenses: cleanExpenses,
      status: params.status || 'active',
      sale_date: params.sale_date?.trim() || null,
      sale_amount: cleanSaleAmount,
      notes: params.notes?.trim() || null,
      recorded_by: user?.id || null,
    };

    const client = getSupabaseClient();
    if (supabaseSyncedMembers && client) {
      try {
        let { data, error: insErr } = await client
          .from('club_projects')
          .insert([basePayload])
          .select()
          .single();

        if (insErr && insErr.message.toLowerCase().includes('recorded_by')) {
          const retry = await client
            .from('club_projects')
            .insert([{ ...basePayload, recorded_by: null }])
            .select()
            .single();
          data = retry.data;
          insErr = retry.error;
        }

        if (insErr) {
          const msg = insErr.message.toLowerCase();
          if (msg.includes('club_projects') || insErr.code === '42P01' || insErr.code === 'PGRST205') {
            setSupabaseProjectsAvailable(false);
          } else {
            throw insErr;
          }
        } else if (data) {
          setSupabaseProjectsAvailable(true);
          const created: ClubProject = {
            ...(data as ClubProject),
            purchase_price: Number((data as ClubProject).purchase_price || cleanPurchasePrice),
            sale_amount: Number((data as ClubProject).sale_amount || cleanSaleAmount),
            project_expenses: normalizeProjectExpenses((data as ClubProject).project_expenses),
          };
          setClubProjects((prev) => [created, ...prev]);
          return { success: true, project: created };
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }

    const localProject: ClubProject = {
      ...basePayload,
      id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setClubProjects((prev) => [localProject, ...prev]);
    return { success: true, project: localProject };
  };

  const updateClubProject = async (
    id: string,
    updates: {
      name: string;
      category: ProjectCategory;
      description: string;
      image_url?: string | null;
      purchase_date: string;
      purchase_price: number;
      quantity_label?: string | null;
      funding_source: ExpensePaymentSource;
      return_destination?: ExpensePaymentSource | null;
      project_expenses: ProjectExpenseItem[];
      status: ProjectStatus;
      sale_date?: string | null;
      sale_amount: number;
      notes?: string | null;
    }
  ) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can edit club projects.' };
    }
    const cleanName = updates.name.trim();
    const cleanPurchasePrice = Math.max(0, Number(updates.purchase_price || 0));
    const cleanSaleAmount = Math.max(0, Number(updates.sale_amount || 0));
    if (!cleanName || cleanPurchasePrice <= 0) {
      return { success: false, error: 'Project name and positive purchase price are required.' };
    }

    const cleanImageUrl = sanitizeProofImageUrl(updates.image_url) || (
      updates.image_url && updates.image_url.trim().startsWith('data:image/')
        ? updates.image_url.trim()
        : null
    );
    const cleanExpenses = normalizeProjectExpenses(updates.project_expenses || []);
    const payload = {
      name: cleanName,
      category: updates.category,
      description: (updates.description || '').trim(),
      image_url: cleanImageUrl,
      purchase_date: updates.purchase_date,
      purchase_price: cleanPurchasePrice,
      quantity_label: updates.quantity_label?.trim() || null,
      funding_source: updates.funding_source,
      return_destination: updates.return_destination || updates.funding_source,
      project_expenses: cleanExpenses,
      status: updates.status,
      sale_date: updates.sale_date?.trim() || null,
      sale_amount: cleanSaleAmount,
      notes: updates.notes?.trim() || null,
      updated_at: new Date().toISOString(),
    };

    const client = getSupabaseClient();
    if (supabaseSyncedMembers && supabaseProjectsAvailable && client && !id.startsWith('proj-')) {
      try {
        const { error: updErr } = await client
          .from('club_projects')
          .update(payload)
          .eq('id', id);
        if (updErr) throw updErr;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }

    setClubProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...payload } : p))
    );
    return { success: true };
  };

  const deleteClubProject = async (id: string) => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Only Admins can delete club projects.' };
    }

    const client = getSupabaseClient();
    if (supabaseSyncedMembers && supabaseProjectsAvailable && client && !id.startsWith('proj-')) {
      try {
        const { error: delErr } = await client
          .from('club_projects')
          .delete()
          .eq('id', id);
        if (delErr) throw delErr;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, error: msg };
      }
    }

    setClubProjects((prev) => prev.filter((p) => p.id !== id));
    return { success: true };
  };

  const sendUnpaidDueReminders = useCallback(
    async (params: {
      month: number;
      year: number;
      memberIds?: string[];
      milestoneDay?: DueReminderScheduleDay | null;
      includePreviousMonths?: boolean;
      customNote?: string;
    }) => {
      if (!isAdmin) {
        return {
          success: false,
          unpaidCount: 0,
          notifiedCount: 0,
          error: 'Unauthorized: Only Admins can dispatch dues notices.',
        };
      }

      const targetMonth = params.month;
      const targetYear = params.year;
      const includePrev = params.includePreviousMonths !== false;
      const currentTarget = getCurrentDhakaCollectionTarget();
      const milestone =
        params.milestoneDay !== undefined
          ? params.milestoneDay
            ? getMilestonePresetByDay(params.milestoneDay)
            : null
          : targetMonth === currentTarget.billingMonth && targetYear === currentTarget.billingYear
          ? currentTarget.milestone
          : null;

      const allUnpaidTargets = getConsolidatedUnpaidMembers({
        members,
        monthlyDues: enrichedDues,
        billingMonth: targetMonth,
        billingYear: targetYear,
        includePreviousMonths: includePrev,
      });

      const selectedIdSet = params.memberIds && params.memberIds.length > 0 ? new Set(params.memberIds) : null;
      const unpaidTargets = selectedIdSet
        ? allUnpaidTargets.filter((t) => selectedIdSet.has(t.member.id))
        : allUnpaidTargets;

      if (unpaidTargets.length === 0) {
        return {
          success: true,
          unpaidCount: 0,
          notifiedCount: 0,
        };
      }

      const manualTag = `m${Date.now().toString(36)}`;
      const client = getSupabaseClient();
      const rows = unpaidTargets.map((target) => {
        const copy = buildConsolidatedDueReminderCopy({
          target,
          milestone,
          customNote: params.customNote,
        });
        const dedupKey = `due-rem-${targetYear}-${String(targetMonth).padStart(2, '0')}-${manualTag}-${target.member.id}`;

        return {
          actor_user_id: user?.id ?? null,
          member_id: target.member.id,
          target_member_id: target.member.id,
          member_code: target.member.member_code,
          member_name: target.member.full_name,
          audience: 'member' as NotificationAudience,
          event_type: 'payment_notice' as NotificationEventType,
          title: copy.title,
          message: copy.message,
          metadata: {
            billing_month: targetMonth,
            billing_year: targetYear,
            milestone_day: milestone?.milestoneDay ?? null,
            include_previous_months: includePrev,
            previous_months_count: target.previousMonths.length,
            previous_principal_due: target.previousPrincipalOutstanding,
            previous_fine_due: target.previousFineOutstanding,
            current_principal_due: target.currentPrincipalOutstanding,
            current_fine_due: target.currentFineOutstanding,
            amount_outstanding: target.grandPrincipalOutstanding,
            total_outstanding: target.grandTotalOutstanding,
            periods: target.allUnpaidMonths.map((p) => ({
              month: p.billingMonth,
              year: p.billingYear,
              label: p.periodLabel,
              shortLabel: p.shortLabel,
              principal: p.principalOutstanding,
              fine: p.fineOutstanding,
              total: p.totalOutstanding,
            })),
            custom_note: params.customNote?.trim() || null,
          },
          dedup_key: dedupKey,
          is_read: false,
        };
      });

      const periodLabel = `${getMonthName(targetMonth)} ${targetYear}`;
      const totalSelectedGrand = unpaidTargets.reduce((sum, t) => sum + t.grandTotalOutstanding, 0);
      const totalSelectedFines = unpaidTargets.reduce((sum, t) => sum + t.grandFineOutstanding, 0);
      const adminAuditRow = {
        actor_user_id: user?.id ?? null,
        member_id: null,
        target_member_id: null,
        member_code: null,
        member_name: myMemberRecord?.full_name || profile?.full_name || 'Treasurer',
        audience: 'admin' as NotificationAudience,
        event_type: 'payment_notice' as NotificationEventType,
        title: `Dues Notice Sent (${unpaidTargets.length} Member${unpaidTargets.length === 1 ? '' : 's'} · ${periodLabel})`,
        message: `${
          includePrev ? 'Consolidated (previous + current)' : periodLabel
        } dues notice delivered to ${unpaidTargets.length} unpaid member${
          unpaidTargets.length === 1 ? '' : 's'
        } (${formatBDT(totalSelectedGrand)} total${
          totalSelectedFines > 0 ? ` incl. ${formatBDT(totalSelectedFines)} fine` : ''
        }).`,
        metadata: {
          billing_month: targetMonth,
          billing_year: targetYear,
          milestone_day: milestone?.milestoneDay ?? null,
          include_previous_months: includePrev,
          unpaid_count: unpaidTargets.length,
          total_outstanding: totalSelectedGrand,
        },
        dedup_key: `due-rem-audit-${targetYear}-${String(targetMonth).padStart(2, '0')}-${manualTag}`,
        is_read: false,
      };

      const notifiedCount = rows.length;
      if (client && supabaseSyncedMembers) {
        try {
          const { error: insErr } = await client.from('notifications').insert([...rows, adminAuditRow]);
          if (insErr) {
            return {
              success: false,
              unpaidCount: unpaidTargets.length,
              notifiedCount: 0,
              error: insErr.message,
            };
          }
          await refreshNotifications();
        } catch (err: unknown) {
          return {
            success: false,
            unpaidCount: unpaidTargets.length,
            notifiedCount: 0,
            error: err instanceof Error ? err.message : String(err),
          };
        }
      } else {
        const localRows: ClubNotification[] = [...rows, adminAuditRow].map((r) => ({
          id: `notif-${r.dedup_key}`,
          ...r,
          created_at: new Date().toISOString(),
        }));
        setNotifications((prev) => [...localRows, ...prev].slice(0, 120));
      }

      return {
        success: true,
        unpaidCount: unpaidTargets.length,
        notifiedCount,
      };
    },
    [
      isAdmin,
      members,
      enrichedDues,
      user?.id,
      myMemberRecord?.full_name,
      profile?.full_name,
      supabaseSyncedMembers,
      refreshNotifications,
    ]
  );

  const resetDemoData = () => {
    if (!isAdmin) return;
    localStorage.removeItem(MEMBERS_STORAGE_KEY);
    localStorage.removeItem(DUES_STORAGE_KEY);
    localStorage.removeItem(BANK_DEPOSITS_STORAGE_KEY);
    localStorage.removeItem(BANK_LOCAL_EXTRAS_KEY);
    localStorage.removeItem(CLUB_EXPENSES_STORAGE_KEY);
    localStorage.removeItem(CLUB_PROJECTS_STORAGE_KEY);
    setMembers(INITIAL_MEMBERS);
    setMonthlyDues(INITIAL_MONTHLY_DUES);
    setPublicMembers(INITIAL_PUBLIC_MEMBERS);
    setBankDeposits([]);
    setClubExpenses([]);
    setClubProjects([]);
  };

  const enrichedPublicMembers = useMemo(() => {
    const dirById = new Map(memberDirectory.map((d) => [d.id, d]));
    const fullById = new Map(members.map((m) => [m.id, m]));
    return publicMembers.map((pm) => {
      const dir = dirById.get(pm.id);
      const full = fullById.get(pm.id);
      const selfRecord = myMemberRecord?.id === pm.id ? myMemberRecord : null;
      return {
        ...pm,
        blood_group: pm.blood_group ?? selfRecord?.blood_group ?? dir?.blood_group ?? full?.blood_group ?? null,
        facebook_url: pm.facebook_url ?? selfRecord?.facebook_url ?? dir?.facebook_url ?? full?.facebook_url ?? null,
      };
    });
  }, [publicMembers, memberDirectory, members, myMemberRecord]);

  const value = useMemo(
    () => ({
      publicMembers: enrichedPublicMembers,
      memberDirectory,
      upcomingBirthdayHighlights,
      members,
      myMemberRecord,
      myDues,
      myFinancialSummary,
      monthlyDues: enrichedDues,
      notifications: memberNotifications,
      adminNotifications,
      announcements,
      unreadNotificationCount,
      adminUnreadNotificationCount,
      bankDeposits: resolvedBankDeposits,
      clubExpenses,
      clubProjects,
      memberFees,
      totalClubPrincipalCollected,
      totalClubFineCollected,
      totalAdmissionFees,
      totalClubCollected,
      totalBankDeposited,
      totalBankInterest,
      totalBankCharges,
      totalBankWithdrawals,
      totalClubExpenses,
      totalCashExpenses,
      totalBankExpenses,
      totalProjectPurchaseCost,
      totalProjectExtraExpenses,
      totalProjectInvested,
      activeProjectsCapital,
      totalProjectRevenue,
      realizedProjectNetPL,
      totalProjectCashImpact,
      netClubAvailableBalance,
      currentBankBalance,
      cashInHandBalance,
      pendingBankDeposit,
      bankDepositProgress,
      publicClubHighlights,
      isLiveSupabaseSynced: supabaseSyncedMembers,
      isLoading,
      error,
      selectedYear,
      selectedMonth,
      defaultDueAmount,
      clubMonthlyTarget,
      stats,
      monthSummaries,
      setSelectedYear,
      setSelectedMonth,
      setDefaultDueAmount,
      refreshData: loadSupabaseData,
      refreshNotifications,
      auditLogs,
      refreshAuditLogs,
      linkMyMemberAccount,
      updateMyContactPhone,
      updateMyMemberProfile,
      logMemberActivity,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      clearNotifications,
      publishAnnouncement,
      deleteAnnouncement,
      sendUnpaidDueReminders,
      addMember,
      updateMember,
      toggleMemberStatus,
      deleteMember,
      generateMonthlyDues,
      markAsPaid,
      recordNewPayment,
      updateDueRecord,
      recordFinePayment,
      waiveMemberFine,
      deleteDueRecord,
      addBankDeposit,
      updateBankDeposit,
      deleteBankDeposit,
      addClubExpense,
      updateClubExpense,
      deleteClubExpense,
      addClubProject,
      updateClubProject,
      deleteClubProject,
      addMemberFee,
      deleteMemberFee,
      resetDemoData,
    }),
    [
      enrichedPublicMembers,
      memberDirectory,
      upcomingBirthdayHighlights,
      members,
      myMemberRecord,
      myDues,
      myFinancialSummary,
      enrichedDues,
      memberNotifications,
      adminNotifications,
      announcements,
      unreadNotificationCount,
      adminUnreadNotificationCount,
      resolvedBankDeposits,
      clubExpenses,
      clubProjects,
      memberFees,
      totalClubPrincipalCollected,
      totalClubFineCollected,
      totalAdmissionFees,
      totalClubCollected,
      totalBankDeposited,
      totalBankInterest,
      totalBankCharges,
      totalBankWithdrawals,
      totalClubExpenses,
      totalCashExpenses,
      totalBankExpenses,
      totalProjectPurchaseCost,
      totalProjectExtraExpenses,
      totalProjectInvested,
      activeProjectsCapital,
      totalProjectRevenue,
      realizedProjectNetPL,
      totalProjectCashImpact,
      netClubAvailableBalance,
      currentBankBalance,
      cashInHandBalance,
      pendingBankDeposit,
      bankDepositProgress,
      publicClubHighlights,
      supabaseSyncedMembers,
      isLoading,
      error,
      selectedYear,
      selectedMonth,
      defaultDueAmount,
      clubMonthlyTarget,
      stats,
      monthSummaries,
      loadSupabaseData,
      refreshNotifications,
      auditLogs,
      refreshAuditLogs,
      logMemberActivity,
      sendUnpaidDueReminders,
      isAdmin,
      canAccessAdmin,
      user,
    ]
  );

  return <ClubDataContext.Provider value={value}>{children}</ClubDataContext.Provider>;
};

export const useClubData = () => {
  const context = useContext(ClubDataContext);
  if (!context) {
    throw new Error('useClubData must be used within a ClubDataProvider');
  }
  return context;
};
