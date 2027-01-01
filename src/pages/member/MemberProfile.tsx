import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Area,
  Brush,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useClubData } from '../../hooks/useClubData';
import { useAuth } from '../../hooks/useAuth';
import { useLiveLocalGreeting } from '../../hooks/useLocalTimeZone';
import { getSupabaseClient, isSupabaseConfigured } from '../../services/supabase/client';
import { formatBDT, formatDate, getMonthName } from '../../utils/formatters';
import {
  calculateDueBreakdown,
  computeDateGatedMemberEquity,
} from '../../utils/fineCalculator';
import { BLOOD_GROUPS } from '../../utils/birthdayUtils';
import {
  formatFacebookHandle,
  getSafeFacebookHref,
  normalizeFacebookInput,
} from '../../utils/socialUtils';
import { StatusBadge } from '../../components/StatusBadge';
import { ClubFundOverviewBand } from '../../components/ClubFundOverviewBand';
import { PersonalBirthdayWishCard } from '../../components/PersonalBirthdayWishCard';
import { MemberUpcomingBirthdayCard } from '../../components/MemberUpcomingBirthdayCard';
import { PaymentReceiptModal } from '../../components/PaymentReceiptModal';
import { ProofImageModal, ProofImagePreviewTarget } from '../../components/ProofImageModal';
import { MemberDocumentsCard } from '../../components/MemberDocumentsCard';
import { ShareTranchesCard } from '../../components/ShareTranchesCard';
import { PageTransition } from '../../components/ui/MotionPrimitives';
import {
  AnimatedNumber,
  ChartFrame,
  SpotCard,
} from '../../components/admin/analytics/AnalyticsPrimitives';
import { KpiSparkCard } from '../../components/admin/analytics/DashboardAnalyticsWidgets';
import { MemberMonthHeatmap } from '../../components/admin/analytics/PageHeroWidgets';
import {
  buildPaymentReceiptPayload,
  downloadPaymentReceiptImage,
  resolvePaymentMethod,
} from '../../utils/receiptGenerator';
import crestImage from '../../assets/images/bondhon_club_crest_1793703027252.jpg';
import { MonthlyDue } from '../../types';
import {
  User,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Lock,
  Eye,
  EyeOff,
  Send,
  KeyRound,
  Droplets,
  Megaphone,
  Bell,
  FileText,
  Facebook,
  Receipt,
  ImageDown,
  Image as ImageIcon,
  Phone,
  Mail,
  Calendar,
  Cake,
  Pencil,
  Briefcase,
  ShieldCheck,
  Check,
} from 'lucide-react';

type WorkspaceTab = 'ledger' | 'timeline' | 'profile' | 'security';

const GRID_STROKE = 'rgba(154, 164, 178, 0.14)';
const AXIS_COLOR = '#9AA4B2';
const COLOR_BLUE = '#5B8DEF';
const COLOR_TEAL = '#3DD6C6';
const COLOR_BRASS = '#D6AC62';
const COLOR_SUCCESS = '#3FB984';
const COLOR_WARNING = '#E5A84B';
const COLOR_DANGER = '#F06A6A';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

interface DonutDatum {
  key: string;
  name: string;
  value: number;
  color: string;
}

const DarkChartTooltip: React.FC<{
  active?: boolean;
  label?: string;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
}> = ({ active, label, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-[#2A2F3A] bg-[#121419] px-3 py-2 text-xs text-[#EDEFF3] tabular-nums">
      {label && <p className="font-semibold text-[#EDEFF3] pb-1 mb-1 border-b border-[#2A2F3A]">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.name} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[#9AA4B2]">
              <span
                className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                style={{ backgroundColor: entry.color || COLOR_BLUE }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-semibold text-[#EDEFF3]">
              {formatBDT(Number(entry.value || 0))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const MemberProfile: React.FC = () => {
  const { user, canAccessAdmin, updatePassword } = useAuth();
  const {
    myMemberRecord,
    myFinancialSummary,
    myDues,
    publicClubHighlights,
    memberFees,
    announcements,
    notifications,
    unreadNotificationCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    totalClubFineCollected,
    totalAdmissionFees,
    totalClubExpenses,
    totalBankCharges,
    totalBankInterest,
    activeProjectsCapital,
    realizedProjectNetPL,
    clubProjects,
    isLoading,
    refreshData,
    refreshNotifications,
    updateMyMemberProfile,
    logMemberActivity,
  } = useClubData();
  const greetingInfo = useLiveLocalGreeting();
  const prefersReduced = useReducedMotion();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('ledger');
  const [ledgerShowAll, setLedgerShowAll] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [hiddenTrend, setHiddenTrend] = useState<Record<string, boolean>>({});
  const [hiddenStatus, setHiddenStatus] = useState<Record<string, boolean>>({});

  // Member-scoped Realtime state (own payments & own notifications only; RLS unchanged)
  const [liveConnected, setLiveConnected] = useState(false);
  const [livePulse, setLivePulse] = useState(0);
  const refreshTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const memberId = myMemberRecord?.id;
    const configured = isSupabaseConfigured();
    const client = getSupabaseClient();
    if (!user || !memberId || !configured || !client) {
      setLiveConnected(false);
      return;
    }

    const triggerSoftRefresh = (includeNotifications: boolean) => {
      setLivePulse(Date.now());
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current);
      }
      refreshTimerRef.current = window.setTimeout(() => {
        refreshTimerRef.current = null;
        void refreshData();
        if (includeNotifications) {
          void refreshNotifications();
        }
      }, 450);
    };

    const handleOffline = () => setLiveConnected(false);
    const handleOnline = () => {
      void refreshData();
      void refreshNotifications();
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    const channel = client
      .channel(`member-profile-live-${memberId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'monthly_dues',
          filter: `member_id=eq.${memberId}`,
        },
        () => {
          triggerSoftRefresh(true);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `member_id=eq.${memberId}`,
        },
        () => {
          triggerSoftRefresh(true);
        }
      )
      .subscribe((subStatus) => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setLiveConnected(false);
          return;
        }
        setLiveConnected(subStatus === 'SUBSCRIBED');
      });

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
      setLiveConnected(false);
      client.removeChannel(channel);
    };
  }, [user, myMemberRecord?.id, refreshData, refreshNotifications]);

  // Change password state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [passLoading, setPassLoading] = useState(false);
  const [passFeedback, setPassFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Personal Profile & Treasurer Notice state
  const [phoneInput, setPhoneInput] = useState(myMemberRecord?.phone || '');
  const [dobInput, setDobInput] = useState(myMemberRecord?.date_of_birth || '');
  const [bloodGroupInput, setBloodGroupInput] = useState(myMemberRecord?.blood_group || '');
  const [facebookInput, setFacebookInput] = useState(myMemberRecord?.facebook_url || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [noticeMessage, setNoticeMessage] = useState('');
  const [noticeSending, setNoticeSending] = useState(false);
  const [noticeFeedback, setNoticeFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [receiptDue, setReceiptDue] = useState<MonthlyDue | null>(null);
  const [proofPreview, setProofPreview] = useState<ProofImagePreviewTarget | null>(null);

  useEffect(() => {
    setPhoneInput(myMemberRecord?.phone || '');
    setDobInput(myMemberRecord?.date_of_birth || '');
    setBloodGroupInput(myMemberRecord?.blood_group || '');
    setFacebookInput(myMemberRecord?.facebook_url || '');
  }, [
    myMemberRecord?.phone,
    myMemberRecord?.date_of_birth,
    myMemberRecord?.blood_group,
    myMemberRecord?.facebook_url,
  ]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [myMemberRecord?.id, myMemberRecord?.profile_image_url]);

  const sortedDuesDesc = useMemo(
    () => [...myDues].sort((a, b) => b.year - a.year || b.month - a.month),
    [myDues]
  );

  const visibleLedgerRows = useMemo(
    () => (ledgerShowAll ? sortedDuesDesc : sortedDuesDesc.slice(0, 8)),
    [sortedDuesDesc, ledgerShowAll]
  );

  const myNotifications = useMemo(() => {
    if (!myMemberRecord) return [];
    return notifications
      .filter(
        (n) =>
          n.member_id === myMemberRecord.id ||
          n.audience === 'all_members'
      )
      .slice(0, 12);
  }, [notifications, myMemberRecord]);

  // Real chronological series for KPI sparklines and Contribution Trend Area Chart
  const trendData = useMemo(() => {
    const asc = [...myDues].sort((a, b) => a.year - b.year || a.month - b.month);
    const shares = myMemberRecord?.shares_count || 1;
    let latestIdx = -1;
    const rows = asc.map((d, idx) => {
      const bd = calculateDueBreakdown(d, shares);
      if (bd.totalPaid > 0) latestIdx = idx;
      return {
        label: `${SHORT_MONTHS[Math.max(0, d.month - 1)]} ${String(d.year).slice(-2)}`,
        Paid: bd.totalPaid,
        Billed: bd.principalDue + bd.fineDue,
        Outstanding: bd.totalOutstanding,
        isPaidMonth: d.status === 'paid' ? 1 : 0,
        isUnpaidMonth: d.status !== 'paid' ? 1 : 0,
        isLatest: false,
      };
    });
    if (latestIdx >= 0 && rows[latestIdx]) {
      rows[latestIdx].isLatest = true;
    }
    return rows;
  }, [myDues, myMemberRecord?.shares_count]);

  const sparkWindow = useMemo(() => trendData.slice(-8), [trendData]);

  const jumpToWorkspaceTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    const el = document.getElementById('member-account-tabs');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassFeedback(null);

    if (newPassword.length < 6) {
      setPassFeedback({ type: 'error', text: 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPassFeedback({ type: 'error', text: 'দুটি পাসওয়ার্ড একরকম হয়নি। অনুগ্রহ করে আবার লিখুন।' });
      return;
    }

    setPassLoading(true);
    const res = await updatePassword(newPassword);
    setPassLoading(false);

    if (res.success) {
      if (myMemberRecord) {
        await logMemberActivity({
          actorUserId: user?.id || null,
          memberId: myMemberRecord.id,
          memberCode: myMemberRecord.member_code,
          memberName: myMemberRecord.full_name,
          eventType: 'password_changed',
          title: 'পাসওয়ার্ড পরিবর্তন',
          message: `${myMemberRecord.full_name} (${myMemberRecord.member_code}) তার পোর্টাল পাসওয়ার্ড পরিবর্তন করেছেন।`,
        });
      }
      setNewPassword('');
      setConfirmPassword('');
      setPassFeedback({
        type: 'success',
        text: 'পাসওয়ার্ড সফলভাবে পরিবর্তিত হয়েছে! পরবর্তী লগইনে এই নতুন পাসওয়ার্ড ব্যবহার করুন।',
      });
    } else {
      setPassFeedback({
        type: 'error',
        text: res.error || 'পাসওয়ার্ড পরিবর্তন করতে সমস্যা হয়েছে।',
      });
    }
  };

  const handleUpdatePersonalProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);

    const fbNorm = normalizeFacebookInput(facebookInput);
    if (!fbNorm.valid) {
      setProfileFeedback({
        type: 'error',
        text: fbNorm.error || 'সঠিক Facebook ID বা প্রোফাইল লিংক দিন।',
      });
      return;
    }

    setProfileSaving(true);
    const res = await updateMyMemberProfile({
      phone: phoneInput,
      date_of_birth: dobInput.trim() || null,
      blood_group: bloodGroupInput || null,
      facebook_url: fbNorm.url,
    });
    setProfileSaving(false);
    if (res.success) {
      setFacebookInput(fbNorm.url || '');
      setProfileFeedback({
        type: 'success',
        text: 'আপনার প্রোফাইল তথ্য (ফোন, জন্মতারিখ, রক্তের গ্রুপ ও Facebook ID) সফলভাবে আপডেট হয়েছে।',
      });
    } else {
      setProfileFeedback({
        type: 'error',
        text: res.error || 'প্রোফাইল তথ্য আপডেট ব্যর্থ হয়েছে।',
      });
    }
  };

  const handleSendNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeMessage.trim() || !myMemberRecord) return;
    setNoticeSending(true);
    setNoticeFeedback(null);

    await logMemberActivity({
      actorUserId: user?.id || null,
      memberId: myMemberRecord.id,
      memberCode: myMemberRecord.member_code,
      memberName: myMemberRecord.full_name,
      eventType: 'payment_notice',
      title: 'সদস্যের পেমেন্ট / তথ্য বার্তা',
      message: `${myMemberRecord.full_name} (${myMemberRecord.member_code}): "${noticeMessage.trim()}"`,
    });

    setNoticeSending(false);
    setNoticeMessage('');
    setNoticeFeedback({
      type: 'success',
      text: 'আপনার বার্তাটি সফলভাবে কোষাধ্যক্ষ / অ্যাডমিন ড্যাশবোর্ডে পাঠানো হয়েছে!',
    });
  };

  if (!myMemberRecord) {
    return (
      <div className="dark admin-live-shell -mx-3 sm:-mx-6 lg:-mx-8 -my-5 sm:-my-7 px-3 sm:px-6 lg:px-8 py-5 sm:py-7 bg-[#0E1014] text-[#EDEFF3] min-h-[calc(100vh-8.5rem)] rounded-none sm:rounded-2xl">
        <PageTransition className="space-y-5">
          <ClubFundOverviewBand highlights={publicClubHighlights} />
          <SpotCard className="max-w-lg mx-auto py-10 px-6 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#5B8DEF]/15 text-[#5B8DEF] flex items-center justify-center">
              <User className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#EDEFF3]">
                {isLoading ? 'Loading Member Account...' : 'Signed In Without Share Profile'}
              </h2>
              <p className="text-xs text-[#9AA4B2] mt-1">
                {isLoading
                  ? `Fetching ledger records for ${user?.email || 'your account'}...`
                  : `Signed in as ${user?.email || 'Club Member'}. You can explore the full club landing page, projects, and directory directly.`}
              </p>
            </div>
            {!isLoading && (
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <Link
                  to="/"
                  className="min-h-[44px] inline-flex items-center px-4 py-2 text-xs font-bold rounded-xl bg-[#5B8DEF] hover:bg-[#4B7DE0] text-[#0E1014] transition-colors"
                >
                  Open Club Home
                </Link>
                <Link
                  to={canAccessAdmin ? '/admin/dashboard' : '/members'}
                  className="min-h-[44px] inline-flex items-center px-4 py-2 text-xs font-semibold rounded-xl bg-[#1F232C] border border-[#2A2F3A] text-[#EDEFF3] transition-colors"
                >
                  {canAccessAdmin ? 'Admin Console' : 'Member Directory'}
                </Link>
              </div>
            )}
          </SpotCard>
        </PageTransition>
      </div>
    );
  }

  const totalActiveSharesSafe = Math.max(1, publicClubHighlights.totalActiveShares || 34);
  const myShares = Math.max(1, myMemberRecord.shares_count || 1);

  const equity = computeDateGatedMemberEquity({
    memberId: myMemberRecord.id,
    memberCode: myMemberRecord.member_code,
    memberJoinDate: myMemberRecord.join_date,
    memberPrincipalPaid: myFinancialSummary.totalPaid,
    memberOwnFinePaid: myFinancialSummary.totalFinePaid,
    memberShares: myShares,
    memberStatus: myMemberRecord.status,
    totalActiveShares: totalActiveSharesSafe,
    totalActiveMembers: publicClubHighlights.totalActiveMembers,
    cohorts: publicClubHighlights.shareCohorts,
    memberFees,
    projects: clubProjects,
    datedPoolEvents: publicClubHighlights.datedPoolEvents,
    totalFineCollected: totalClubFineCollected,
    totalAdmissionFees,
    totalBankInterest,
    totalClubExpenses,
    totalBankCharges,
    realizedProjectNetPL,
    activeProjectsCapital,
  });

  const paidProgress =
    myFinancialSummary.totalBilled > 0
      ? Math.min(
          100,
          Math.round((equity.myTotalCashPaid / myFinancialSummary.totalBilled) * 100)
        )
      : 100;

  const liquidSharePct =
    equity.myTotalEquityBalance > 0
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round((Math.max(0, equity.myLiquidEquityBalance) / equity.myTotalEquityBalance) * 100)
          )
        )
      : 100;
  const projectSharePct = Math.max(0, 100 - liquidSharePct);

  const paidVsDueDonut: DonutDatum[] = [
    { key: 'paid', name: 'Principal Paid', value: Math.max(0, myFinancialSummary.totalPaid), color: COLOR_BLUE },
    { key: 'finePaid', name: 'Fines Paid', value: Math.max(0, myFinancialSummary.totalFinePaid), color: COLOR_TEAL },
    { key: 'due', name: 'Principal Due', value: Math.max(0, myFinancialSummary.principalOutstanding), color: COLOR_DANGER },
    { key: 'fineDue', name: 'Pending Fines', value: Math.max(0, myFinancialSummary.totalFinePending), color: COLOR_WARNING },
  ].filter((d) => d.value > 0);

  const visibleStatusDonut = paidVsDueDonut.filter((d) => !hiddenStatus[d.key]);
  const visibleStatusTotal = visibleStatusDonut.reduce((s, d) => s + d.value, 0);

  const equityDonutData: DonutDatum[] = [
    { key: 'principal', name: 'Principal Deposited', value: Math.max(0, equity.myPrincipalEquity), color: COLOR_BLUE },
    { key: 'fineDiv', name: 'Fine Pool Dividend', value: Math.max(0, equity.myFinePoolDividend), color: COLOR_TEAL },
    { key: 'entryDiv', name: 'Entry Fee Dividend', value: Math.max(0, equity.myAdmissionFeeDividend), color: COLOR_BRASS },
    {
      key: 'gainDiv',
      name: 'Interest & Project Gain',
      value: Math.max(0, equity.myInterestDividend + equity.myProjectPLShare),
      color: COLOR_SUCCESS,
    },
  ].filter((d) => d.value > 0);

  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - paidProgress / 100);

  const firstName = myMemberRecord.full_name.trim().split(/\s+/)[0] || myMemberRecord.full_name;
  const initials =
    myMemberRecord.full_name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'M';
  const avatarUrl = !avatarFailed ? myMemberRecord.profile_image_url : null;
  const safeFacebookHref = getSafeFacebookHref(myMemberRecord.facebook_url);

  const renderLatestDot = (props: any) => {
    const { cx, cy, payload } = props;
    if (!payload?.isLatest || cx === undefined || cy === undefined) {
      return <g key={`empty-${cx}`} />;
    }
    return (
      <g key={`latest-${cx}-${cy}`}>
        <circle cx={cx} cy={cy} r={8} fill={COLOR_TEAL} opacity={0.28} className="adm-dot-ping" />
        <circle cx={cx} cy={cy} r={4} fill={COLOR_TEAL} stroke="#0E1014" strokeWidth={1.5} />
      </g>
    );
  };

  return (
    <div className="dark admin-live-shell -mx-3 sm:-mx-6 lg:-mx-8 -my-5 sm:-my-7 px-3 sm:px-6 lg:px-8 py-5 sm:py-7 bg-[#0E1014] text-[#EDEFF3] min-h-[calc(100vh-8.5rem)] rounded-none sm:rounded-2xl">
      <PageTransition className="space-y-5 sm:space-y-6">
        {/* 1. Keep Watch, Weather, Total Club Taka & #1 Top Contributor */}
        <ClubFundOverviewBand
          highlights={publicClubHighlights}
          currentMemberId={myMemberRecord.id}
        />

        {/* 2. Keep Contextual Birthday Cards */}
        <PersonalBirthdayWishCard member={myMemberRecord} />
        <MemberUpcomingBirthdayCard />

        {/* 3. PROFILE HERO: Photo w/ Animated Payment Progress Ring + Shareholder Equity */}
        <section
          aria-label="Member Profile Hero and Shareholder Equity"
          className="relative overflow-hidden rounded-2xl border border-[#2A2F3A] bg-[#171A21] p-5 sm:p-6"
        >
          {/* Faint aurora glow strictly behind profile hero */}
          <div
            aria-hidden="true"
            className="adm-aurora-blob pointer-events-none absolute -top-24 -left-16 w-72 h-72 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(91,141,239,0.2) 0%, rgba(61,214,198,0.1) 48%, transparent 74%)',
              filter: 'blur(38px)',
            }}
          />

          <div className="relative z-10 grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
            {/* Left 7 Cols: Avatar Progress Ring + Identity + Actions */}
            <div className="xl:col-span-7 flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
              {/* Photo inside Animated Payment Progress Ring */}
              <div className="relative w-32 h-32 mx-auto sm:mx-0 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 132 132" className="w-full h-full -rotate-90">
                  <defs>
                    <linearGradient id="member-profile-ring" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor={COLOR_BLUE} />
                      <stop offset="55%" stopColor={COLOR_TEAL} />
                      <stop offset="100%" stopColor={COLOR_BRASS} />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="66"
                    cy="66"
                    r={ringRadius}
                    fill="none"
                    stroke="#2A2F3A"
                    strokeWidth="7"
                  />
                  <motion.circle
                    cx="66"
                    cy="66"
                    r={ringRadius}
                    fill="none"
                    stroke="url(#member-profile-ring)"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    initial={
                      prefersReduced
                        ? { strokeDashoffset: ringOffset }
                        : { strokeDashoffset: ringCircumference }
                    }
                    animate={{ strokeDashoffset: ringOffset }}
                    transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                  />
                </svg>

                <div className="absolute inset-[13px] rounded-full overflow-hidden bg-[#1F232C] border border-[#2A2F3A] flex items-center justify-center text-[#EDEFF3] font-extrabold text-2xl">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={myMemberRecord.full_name}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <span>{initials}</span>
                  )}
                </div>

                <span className="absolute -bottom-1 px-2 py-0.5 rounded-full bg-[#121419] border border-[#2A2F3A] text-xs font-bold text-[#3DD6C6] tabular-nums">
                  {paidProgress}%
                </span>
              </div>

              {/* Member Identity Copy */}
              <div className="flex-1 min-w-0 space-y-2.5 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs">
                  <span className="text-[#3DD6C6] font-medium">
                    {greetingInfo.celestialEmoji} {greetingInfo.greeting}, {firstName}
                  </span>
                  {liveConnected && (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#3FB984]/12 border border-[#3FB984]/35 text-xs font-semibold text-[#3FB984]">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="adm-dot-ping absolute inline-flex h-full w-full rounded-full bg-[#3FB984]" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#3FB984]" />
                      </span>
                      Live
                    </span>
                  )}
                  <StatusBadge status={myFinancialSummary.currentStatus} size="sm" />
                </div>

                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#EDEFF3] leading-tight truncate">
                  {myMemberRecord.full_name}
                </h1>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2.5 gap-y-1 text-xs text-[#9AA4B2]">
                  <span className="font-mono font-bold text-[#D6AC62]">
                    {myMemberRecord.member_code}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#EDEFF3]">
                    {myMemberRecord.designation || 'Member'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#F06A6A] font-semibold">
                    <Droplets className="w-3.5 h-3.5" />
                    <span>{myMemberRecord.blood_group || 'Blood N/A'}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {myShares} {myShares > 1 ? 'Shares' : 'Share'}
                  </span>
                </div>

                {/* Action buttons (NO QR code / label) */}
                <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <Link
                    to={`/members/${encodeURIComponent(myMemberRecord.member_code)}`}
                    className="min-h-[44px] sm:min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1F232C] hover:bg-[#262B36] border border-[#2A2F3A] text-xs font-semibold text-[#EDEFF3] transition-colors whitespace-nowrap"
                  >
                    <User className="w-3.5 h-3.5 text-[#5B8DEF]" />
                    <span>View Profile</span>
                  </Link>
                  <Link
                    to="/member/payment-history"
                    className="min-h-[44px] sm:min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1F232C] hover:bg-[#262B36] border border-[#2A2F3A] text-xs font-semibold text-[#EDEFF3] transition-colors whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#D6AC62]" />
                    <span>Full Ledger</span>
                  </Link>
                  <Link
                    to="/member/projects"
                    className="min-h-[44px] sm:min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5B8DEF] hover:bg-[#4B7DE0] text-xs font-bold text-[#0E1014] transition-colors whitespace-nowrap"
                  >
                    <Briefcase className="w-3.5 h-3.5" />
                    <span>Projects ({clubProjects.length})</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Net Shareholder Equity & Allocation Track */}
            <div className="xl:col-span-5 xl:border-l xl:border-[#2A2F3A] xl:pl-6 space-y-3.5 min-w-0">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-medium text-[#9AA4B2] block">
                    Net Shareholder Equity
                  </span>
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#EDEFF3] tabular-nums mt-0.5">
                    <AnimatedNumber
                      value={equity.myTotalEquityBalance}
                      formatter={(v) => formatBDT(Math.round(v))}
                    />
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold tabular-nums mt-1 ${
                    equity.myNetCommonPoolAdjustment >= 0
                      ? 'text-[#3FB984]'
                      : 'text-[#F06A6A]'
                  }`}
                >
                  {equity.myNetCommonPoolAdjustment >= 0 ? '+' : '-'}
                  {formatBDT(Math.abs(equity.myNetCommonPoolAdjustment))} pool net
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                  <span className="text-[#EDEFF3] font-medium">
                    Liquid {liquidSharePct}% ({formatBDT(equity.myLiquidEquityBalance)})
                  </span>
                  <span className="text-[#D6AC62] font-medium">
                    Projects {projectSharePct}% ({formatBDT(equity.myActiveProjectAllocation)})
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#121419] border border-[#2A2F3A] overflow-hidden flex">
                  <motion.div
                    initial={prefersReduced ? { width: `${liquidSharePct}%` } : { width: 0 }}
                    animate={{ width: `${liquidSharePct}%` }}
                    transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full bg-[#5B8DEF]"
                  />
                  {projectSharePct > 0 && (
                    <motion.div
                      initial={prefersReduced ? { width: `${projectSharePct}%` } : { width: 0 }}
                      animate={{ width: `${projectSharePct}%` }}
                      transition={{ duration: 0.8, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                      className="h-full bg-[#D6AC62]"
                    />
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-[#9AA4B2]">
                <ShieldCheck className="w-4 h-4 text-[#3DD6C6] shrink-0" />
                <span className="truncate">
                  Since <strong className="font-mono text-[#EDEFF3]">{formatDate(equity.memberJoinDate)}</strong>
                  {' · '}
                  {equity.hasShareIncrease
                    ? `+${equity.totalIncreasedShares} added (prior P&L excluded)`
                    : `${equity.eligibleProjectsCount} eligible club projects`}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 4. 4 ANIMATED KPI SPARK CARDS */}
        <section
          aria-label="Member Financial KPIs"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4"
        >
          <KpiSparkCard
            label="Total Paid"
            value={myFinancialSummary.totalPaid}
            sublabel={`Fines paid: ${formatBDT(myFinancialSummary.totalFinePaid)}`}
            sparkData={sparkWindow.map((r) => r.Paid)}
            sparkColor={COLOR_BLUE}
            delay={0.04}
            pulseStamp={livePulse}
          />
          <KpiSparkCard
            label="Paid Months"
            value={myFinancialSummary.totalPaidMonths}
            formatter={(v) => `${Math.round(v)} mo`}
            sublabel={`${paidProgress}% overall settled`}
            sparkData={sparkWindow.map((r) => r.isPaidMonth)}
            sparkColor={COLOR_SUCCESS}
            delay={0.08}
            pulseStamp={livePulse}
          />
          <KpiSparkCard
            label="Outstanding Dues & Fines"
            value={myFinancialSummary.totalOutstanding}
            sublabel={
              myFinancialSummary.totalFinePending > 0
                ? `Includes ${formatBDT(myFinancialSummary.totalFinePending)} fine`
                : 'No pending late fines'
            }
            sparkData={sparkWindow.map((r) => r.Outstanding)}
            sparkColor={COLOR_DANGER}
            positiveIsGood={false}
            delay={0.12}
            pulseStamp={livePulse}
          />
          <KpiSparkCard
            label="Unpaid Months"
            value={myFinancialSummary.unpaidMonthsCount}
            formatter={(v) => `${Math.round(v)} mo`}
            sublabel={`Rate: ${formatBDT(myFinancialSummary.monthlyContribution)}/mo`}
            sparkData={sparkWindow.map((r) => r.isUnpaidMonth)}
            sparkColor={COLOR_WARNING}
            positiveIsGood={false}
            delay={0.16}
            pulseStamp={livePulse}
          />
        </section>

        {/* 5. CHARTS: Month-by-Month Payment Heatmap + Paid vs Due Donut + Contribution Trend */}
        <MemberMonthHeatmap
          ledger={myDues}
          sharesCount={myShares}
          canEditAdmin={false}
          pulseStamp={livePulse}
          onSelectCycle={(entry) => {
            if (calculateDueBreakdown(entry, myShares).totalPaid > 0) {
              setReceiptDue(entry);
            }
          }}
        />

        <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-5 min-w-0">
            <ChartFrame
              title="Paid vs Due Breakdown"
              subtitle="Personal principal & late-fee balance ratio"
              legend={paidVsDueDonut.map((d) => ({
                key: d.key,
                label: d.name,
                color: d.color,
              }))}
              hiddenSeries={hiddenStatus}
              onToggleSeries={(key) =>
                setHiddenStatus((prev) => ({ ...prev, [key]: !prev[key] }))
              }
              empty={visibleStatusDonut.length === 0}
              delay={0.08}
              pulseStamp={livePulse}
            >
              {(isFs) => (
                <div className={`relative w-full ${isFs ? 'h-[360px]' : 'h-[235px]'}`}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={visibleStatusDonut}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={isFs ? 88 : 64}
                        outerRadius={isFs ? 128 : 92}
                        paddingAngle={3}
                        stroke="none"
                        animationDuration={750}
                      >
                        {visibleStatusDonut.map((entry) => (
                          <Cell key={entry.key} fill={entry.color} />
                        ))}
                      </Pie>
                      <RechartsTooltip content={<DarkChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-xs text-[#9AA4B2]">Settled</span>
                    <span className="text-xl font-extrabold text-[#EDEFF3] tabular-nums mt-0.5">
                      {paidProgress}%
                    </span>
                    <span className="text-xs text-[#9AA4B2] tabular-nums">
                      {formatBDT(visibleStatusTotal)}
                    </span>
                  </div>
                </div>
              )}
            </ChartFrame>
          </div>

          <div className="xl:col-span-7 min-w-0">
            <ChartFrame
              title="Contribution Trend"
              subtitle="Monthly verified payments compared against billed cycle amounts"
              legend={[
                { key: 'Paid', label: 'Paid', color: COLOR_BLUE },
                { key: 'Billed', label: 'Billed', color: COLOR_BRASS, dashed: true },
              ]}
              hiddenSeries={hiddenTrend}
              onToggleSeries={(key) =>
                setHiddenTrend((prev) => ({ ...prev, [key]: !prev[key] }))
              }
              empty={trendData.length === 0}
              delay={0.14}
              pulseStamp={livePulse}
            >
              {(isFs) => (
                <div className={`relative w-full overflow-hidden ${isFs ? 'h-[400px]' : 'h-[235px]'}`}>
                  <div
                    aria-hidden="true"
                    className="adm-chart-shine pointer-events-none absolute inset-y-4 left-0 w-24 z-10"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent, rgba(91,141,239,0.09), transparent)',
                    }}
                  />
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={trendData} margin={{ top: 8, right: 12, left: -8, bottom: 4 }}>
                      <defs>
                        <linearGradient id="memberTrendGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={COLOR_BLUE} stopOpacity={0.38} />
                          <stop offset="70%" stopColor={COLOR_TEAL} stopOpacity={0.08} />
                          <stop offset="100%" stopColor={COLOR_TEAL} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: AXIS_COLOR }} axisLine={false} tickLine={false} />
                      <YAxis
                        tick={{ fontSize: 11, fill: AXIS_COLOR }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `৳${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                      />
                      <RechartsTooltip content={<DarkChartTooltip />} cursor={{ stroke: 'rgba(154,164,178,0.28)' }} />
                      {!hiddenTrend.Paid && (
                        <Area
                          type="monotone"
                          dataKey="Paid"
                          stroke={COLOR_BLUE}
                          strokeWidth={2.4}
                          fill="url(#memberTrendGrad)"
                          dot={renderLatestDot}
                          activeDot={{ r: 5, fill: COLOR_TEAL, stroke: '#0E1014', strokeWidth: 2 }}
                          animationDuration={850}
                        />
                      )}
                      {!hiddenTrend.Billed && (
                        <Line
                          type="monotone"
                          dataKey="Billed"
                          stroke={COLOR_BRASS}
                          strokeDasharray="5 4"
                          strokeWidth={1.8}
                          dot={false}
                          animationDuration={700}
                        />
                      )}
                      {trendData.length > 6 && (
                        <Brush dataKey="label" height={20} stroke="#2A2F3A" fill="#121419" travellerWidth={8} />
                      )}
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              )}
            </ChartFrame>
          </div>
        </section>

        {/* Share & Name Ownership Tranches Card (Preserved) */}
        <ShareTranchesCard
          equity={equity}
          totalShares={myShares}
          memberStatus={myMemberRecord.status}
        />

        {/* 6. ORGANISED ANIMATED TABS: Billing Ledger, Timeline & Alerts, Profile & Docs, Security & Message */}
        <SpotCard className="overflow-hidden">
          <div id="member-account-tabs">
            <div className="px-4 sm:px-5 border-b border-[#2A2F3A] bg-[#121419] flex items-center gap-1 max-w-full overflow-x-auto">
              {(
                [
                  { id: 'ledger', label: `Billing Ledger (${myDues.length})` },
                  {
                    id: 'timeline',
                    label: `Announcements & Alerts (${announcements.length + unreadNotificationCount})`,
                  },
                  { id: 'profile', label: 'Profile & Docs' },
                  { id: 'security', label: 'Password & Message Admin' },
                ] as const
              ).map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative min-h-[48px] px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive ? 'text-[#EDEFF3]' : 'text-[#9AA4B2] hover:text-[#EDEFF3]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {isActive && (
                      <motion.span
                        layoutId="member-profile-tab-indicator"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[#5B8DEF]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {activeTab === 'ledger' && (
                <motion.div
                  key="tab-ledger"
                  initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                >
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 z-10 bg-[#121419] text-[#9AA4B2] border-b border-[#2A2F3A]">
                        <tr>
                          <th className="py-3 px-5 font-semibold whitespace-nowrap">Period &amp; Payment</th>
                          <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Billed</th>
                          <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Paid</th>
                          <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Due</th>
                          <th className="py-3 px-4 font-semibold text-center whitespace-nowrap">Status</th>
                          <th className="py-3 px-5 font-semibold text-right whitespace-nowrap">Receipt</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#2A2F3A]">
                        {visibleLedgerRows.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-10 text-center text-[#9AA4B2]">
                              No billing records available.
                            </td>
                          </tr>
                        ) : (
                          visibleLedgerRows.map((d) => {
                            const bd = calculateDueBreakdown(d, myMemberRecord.shares_count);
                            const methodLabel = bd.totalPaid > 0 ? resolvePaymentMethod(d) : null;
                            return (
                              <tr key={d.id} className="h-12 hover:bg-[#1F232C] transition-colors">
                                <td className="py-3 px-5 whitespace-nowrap">
                                  <span className="font-semibold text-[#EDEFF3] block">
                                    {getMonthName(d.month)} {d.year}
                                  </span>
                                  <span className="text-xs text-[#9AA4B2] block mt-0.5 tabular-nums">
                                    {d.paid_at ? formatDate(d.paid_at) : 'Unpaid cycle'}
                                    {methodLabel ? ` · ${methodLabel}` : ''}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">
                                  <span className="text-[#EDEFF3] font-medium block">
                                    {formatBDT(bd.principalDue)}
                                  </span>
                                  {bd.fineDue > 0 && (
                                    <span className="text-xs text-[#D6AC62] block">
                                      Fine: {formatBDT(bd.fineDue)}
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-right tabular-nums font-semibold text-[#3DD6C6] whitespace-nowrap">
                                  {formatBDT(bd.totalPaid)}
                                </td>
                                <td className="py-3 px-4 text-right tabular-nums font-semibold text-[#F06A6A] whitespace-nowrap">
                                  {bd.totalOutstanding > 0 ? formatBDT(bd.totalOutstanding) : '—'}
                                </td>
                                <td className="py-3 px-4 text-center whitespace-nowrap">
                                  <StatusBadge status={d.status} size="sm" />
                                </td>
                                <td className="py-3 px-5 text-right whitespace-nowrap">
                                  {bd.totalPaid > 0 || d.proof_image_url ? (
                                    <div className="flex items-center justify-end gap-1">
                                      {d.proof_image_url && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setProofPreview({
                                              url: d.proof_image_url!,
                                              title: `Payment Proof — ${getMonthName(d.month)} ${d.year}`,
                                              subtitle: `${methodLabel || 'Payment'} · ${formatBDT(bd.totalPaid)}`,
                                            })
                                          }
                                          className="min-w-[40px] min-h-[44px] sm:min-w-[34px] sm:min-h-[44px] inline-flex items-center justify-center text-[#D6AC62] hover:bg-[#D6AC62]/15 rounded-lg cursor-pointer"
                                          title="View Payment Proof Image"
                                        >
                                          <ImageIcon className="w-4 h-4" />
                                        </button>
                                      )}
                                      {bd.totalPaid > 0 && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const payload = buildPaymentReceiptPayload(
                                                d,
                                                myMemberRecord,
                                                'Authorized Club Treasurer'
                                              );
                                              downloadPaymentReceiptImage(payload, crestImage);
                                            }}
                                            className="min-w-[40px] min-h-[44px] sm:min-w-[34px] sm:min-h-[44px] inline-flex items-center justify-center text-[#5B8DEF] hover:bg-[#5B8DEF]/15 rounded-lg cursor-pointer"
                                            title="Download Receipt Image (PNG)"
                                          >
                                            <ImageDown className="w-4 h-4" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setReceiptDue(d)}
                                            className="min-w-[40px] min-h-[44px] sm:min-w-[34px] sm:min-h-[44px] inline-flex items-center justify-center text-[#3DD6C6] hover:bg-[#3DD6C6]/15 rounded-lg cursor-pointer"
                                            title="Preview / Print Official Receipt"
                                          >
                                            <Receipt className="w-4 h-4" />
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-[#9AA4B2]">—</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="px-4 sm:px-5 py-3.5 border-t border-[#2A2F3A] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#9AA4B2]">
                      Showing {visibleLedgerRows.length} of {sortedDuesDesc.length} billing cycles
                    </span>
                    <div className="flex items-center gap-3">
                      {sortedDuesDesc.length > 8 && (
                        <button
                          type="button"
                          onClick={() => setLedgerShowAll((prev) => !prev)}
                          className="font-semibold text-[#EDEFF3] hover:text-[#5B8DEF] cursor-pointer"
                        >
                          {ledgerShowAll ? 'Show Latest 8' : 'Show All'}
                        </button>
                      )}
                      <Link
                        to="/member/payment-history"
                        className="inline-flex items-center gap-1 font-semibold text-[#5B8DEF] hover:underline whitespace-nowrap"
                      >
                        <span>Open Full History</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'timeline' && (
                <motion.div
                  key="tab-timeline"
                  initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6"
                >
                  {/* Announcements Timeline */}
                  <div className="lg:col-span-7 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Megaphone className="w-4 h-4 text-[#D6AC62]" />
                        <h3 className="text-sm font-bold text-[#EDEFF3]">
                          Club Announcements Timeline
                        </h3>
                      </div>
                      <span className="text-xs text-[#9AA4B2] tabular-nums">
                        {announcements.length} bulletins
                      </span>
                    </div>

                    {announcements.length === 0 ? (
                      <div className="py-10 text-center text-xs text-[#9AA4B2] rounded-xl border border-dashed border-[#2A2F3A]">
                        No announcements published yet.
                      </div>
                    ) : (
                      <div className="relative pl-5 space-y-3.5 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-[#2A2F3A]">
                        {announcements.map((ann) => {
                          const dotColor =
                            ann.category === 'urgent'
                              ? 'bg-[#F06A6A]'
                              : ann.category === 'finance'
                              ? 'bg-[#D6AC62]'
                              : ann.category === 'event'
                              ? 'bg-[#3DD6C6]'
                              : 'bg-[#5B8DEF]';
                          return (
                            <article key={ann.id} className="relative">
                              <span
                                className={`absolute -left-5 top-2.5 w-2.5 h-2.5 rounded-full ring-4 ring-[#171A21] ${dotColor}`}
                              />
                              <div className="rounded-xl bg-[#121419] border border-[#2A2F3A] p-4 space-y-1.5">
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <span className="font-semibold text-[#D6AC62] capitalize">
                                    {ann.category}
                                  </span>
                                  <span className="text-[#9AA4B2] tabular-nums">
                                    {formatDate(ann.created_at)}
                                  </span>
                                </div>
                                <h4 className="text-sm font-bold text-[#EDEFF3]">{ann.title}</h4>
                                <p className="text-xs text-[#9AA4B2] leading-relaxed whitespace-pre-line">
                                  {ann.body}
                                </p>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Personal Notifications Feed */}
                  <div className="lg:col-span-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Bell className="w-4 h-4 text-[#5B8DEF]" />
                        <h3 className="text-sm font-bold text-[#EDEFF3]">
                          Notifications
                        </h3>
                      </div>
                      {unreadNotificationCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void markAllNotificationsAsRead('member')}
                          className="text-xs font-medium text-[#5B8DEF] hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>

                    {myNotifications.length === 0 ? (
                      <div className="py-10 text-center text-xs text-[#9AA4B2] rounded-xl border border-dashed border-[#2A2F3A]">
                        You&apos;re all caught up. No personal notifications yet.
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                        {myNotifications.map((n) => (
                          <div
                            key={n.id}
                            className={`rounded-xl border p-3.5 text-xs space-y-1 ${
                              n.is_read
                                ? 'bg-[#121419]/60 border-[#2A2F3A]'
                                : 'bg-[#5B8DEF]/10 border-[#5B8DEF]/35'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-semibold text-[#EDEFF3] leading-snug">
                                {n.title}
                              </span>
                              {!n.is_read && (
                                <button
                                  type="button"
                                  onClick={() => void markNotificationAsRead(n.id)}
                                  className="inline-flex items-center gap-1 text-xs text-[#3DD6C6] hover:underline cursor-pointer shrink-0"
                                  title="Mark as read"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>Read</span>
                                </button>
                              )}
                            </div>
                            <p className="text-[#9AA4B2] leading-relaxed">{n.message}</p>
                            <span className="text-xs text-[#9AA4B2]/80 block tabular-nums">
                              {formatDate(n.created_at)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}

              {activeTab === 'profile' && (
                <motion.div
                  key="tab-profile"
                  initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  className="p-4 sm:p-6 space-y-6"
                >
                  {/* Contact / Privacy Summary Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs pb-5 border-b border-[#2A2F3A]">
                    {myMemberRecord.father_name && (
                      <div className="rounded-xl bg-[#121419] border border-[#2A2F3A] px-3.5 py-2.5">
                        <span className="text-[#9AA4B2] block">Father</span>
                        <span className="font-semibold text-[#EDEFF3]">{myMemberRecord.father_name}</span>
                      </div>
                    )}
                    <div className="rounded-xl bg-[#121419] border border-[#2A2F3A] px-3.5 py-2.5">
                      <span className="text-[#9AA4B2] flex items-center gap-1">
                        <Phone className="w-3 h-3" /> Phone
                      </span>
                      <span className="font-mono font-semibold text-[#EDEFF3] tabular-nums">
                        {myMemberRecord.phone || '—'}
                      </span>
                    </div>
                    {myMemberRecord.email && (
                      <div className="rounded-xl bg-[#121419] border border-[#2A2F3A] px-3.5 py-2.5 min-w-0">
                        <span className="text-[#9AA4B2] flex items-center gap-1">
                          <Mail className="w-3 h-3" /> Email
                        </span>
                        <span className="font-medium text-[#EDEFF3] truncate block">
                          {myMemberRecord.email}
                        </span>
                      </div>
                    )}
                    <div className="rounded-xl bg-[#121419] border border-[#2A2F3A] px-3.5 py-2.5">
                      <span className="text-[#9AA4B2] flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> Joined
                      </span>
                      <span className="font-mono font-semibold text-[#EDEFF3] tabular-nums">
                        {formatDate(myMemberRecord.join_date)} · {myShares} sh
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#121419] border border-[#2A2F3A] px-3.5 py-2.5">
                      <span className="text-[#9AA4B2] flex items-center gap-1">
                        <Cake className="w-3 h-3 text-[#D6AC62]" /> Birth Date (Private)
                      </span>
                      <span className="font-mono font-semibold text-[#EDEFF3] inline-flex items-center gap-1">
                        {myMemberRecord.date_of_birth
                          ? formatDate(myMemberRecord.date_of_birth)
                          : 'Not set'}
                        <Lock className="w-3 h-3 text-[#9AA4B2]" />
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#121419] border border-[#2A2F3A] px-3.5 py-2.5 min-w-0">
                      <span className="text-[#9AA4B2] flex items-center gap-1">
                        <Facebook className="w-3 h-3 text-[#5B8DEF]" /> Facebook
                      </span>
                      {safeFacebookHref ? (
                        <a
                          href={safeFacebookHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-[#5B8DEF] hover:underline truncate block"
                        >
                          {formatFacebookHandle(safeFacebookHref)}
                        </a>
                      ) : (
                        <span className="text-[#9AA4B2]">Not linked</span>
                      )}
                    </div>
                  </div>

                  {/* Update Profile & Privacy Form */}
                  <form onSubmit={handleUpdatePersonalProfile} className="space-y-4 text-xs">
                    <div>
                      <h3 className="text-sm font-bold text-[#EDEFF3] flex items-center gap-2">
                        <Pencil className="w-4 h-4 text-[#5B8DEF]" />
                        <span>Update Personal Contact &amp; Privacy Info</span>
                      </h3>
                      <p className="text-xs text-[#9AA4B2] mt-0.5">
                        Phone, Blood Group &amp; Facebook ID appear on the club directory. Birth date remains private.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-semibold text-[#EDEFF3] mb-1.5">
                          Phone Number
                        </label>
                        <input
                          type="tel"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder="+880 17XX-XXXXXX"
                          className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#121419] border border-[#2A2F3A] rounded-xl font-mono text-xs text-[#EDEFF3] focus:outline-hidden focus:ring-2 focus:ring-[#5B8DEF]"
                        />
                      </div>

                      <div>
                        <label className="font-semibold text-[#EDEFF3] mb-1.5 flex items-center gap-1.5">
                          <Droplets className="w-3.5 h-3.5 text-[#F06A6A]" />
                          <span>Blood Group (Public)</span>
                        </label>
                        <select
                          value={bloodGroupInput}
                          onChange={(e) => setBloodGroupInput(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#121419] border border-[#2A2F3A] rounded-xl font-mono text-xs text-[#EDEFF3] focus:outline-hidden focus:ring-2 focus:ring-[#5B8DEF] cursor-pointer"
                        >
                          <option value="">Not specified</option>
                          {BLOOD_GROUPS.map((bg) => (
                            <option key={bg} value={bg}>
                              {bg}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="font-semibold text-[#EDEFF3] mb-1.5 flex items-center gap-1.5">
                          <Facebook className="w-3.5 h-3.5 text-[#5B8DEF]" />
                          <span>Facebook ID / Profile Link</span>
                        </label>
                        <input
                          type="text"
                          value={facebookInput}
                          onChange={(e) => setFacebookInput(e.target.value)}
                          placeholder="e.g. tanvir.khan or URL"
                          className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#121419] border border-[#2A2F3A] rounded-xl text-xs text-[#EDEFF3] focus:outline-hidden focus:ring-2 focus:ring-[#5B8DEF]"
                        />
                      </div>

                      <div>
                        <label className="font-semibold text-[#EDEFF3] mb-1.5 flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-[#D6AC62]" />
                          <span>Date of Birth (Private)</span>
                        </label>
                        <input
                          type="date"
                          value={dobInput}
                          onChange={(e) => setDobInput(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#121419] border border-[#2A2F3A] rounded-xl font-mono text-xs text-[#EDEFF3] focus:outline-hidden focus:ring-2 focus:ring-[#5B8DEF]"
                        />
                      </div>
                    </div>

                    {profileFeedback && (
                      <div
                        className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
                          profileFeedback.type === 'success'
                            ? 'bg-[#3FB984]/12 text-[#3FB984] border-[#3FB984]/30'
                            : 'bg-[#F06A6A]/12 text-[#F06A6A] border-[#F06A6A]/30'
                        }`}
                      >
                        {profileFeedback.type === 'success' ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                        ) : (
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        )}
                        <span>{profileFeedback.text}</span>
                      </div>
                    )}

                    <div className="pt-1 flex justify-end">
                      <button
                        type="submit"
                        disabled={profileSaving}
                        className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#5B8DEF] hover:bg-[#4B7DE0] text-[#0E1014] font-bold rounded-xl text-xs cursor-pointer disabled:opacity-50 transition-colors whitespace-nowrap"
                      >
                        {profileSaving ? 'Saving Profile...' : 'Save Personal Info'}
                      </button>
                    </div>
                  </form>

                  {/* Member Documents */}
                  <div className="pt-6 border-t border-[#2A2F3A]">
                    <MemberDocumentsCard
                      memberId={myMemberRecord.id}
                      memberName={myMemberRecord.full_name}
                      uploadedBy={user?.id || null}
                      readOnly
                    />
                  </div>
                </motion.div>
              )}

              {activeTab === 'security' && (
                <motion.div
                  key="tab-security"
                  initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs divide-y md:divide-y-0 md:divide-x divide-[#2A2F3A]"
                >
                  <form onSubmit={handleChangePassword} className="space-y-4 md:pr-5">
                    <div>
                      <h3 className="text-sm font-bold text-[#EDEFF3]">
                        Update Portal Password
                      </h3>
                      <p className="text-xs text-[#9AA4B2] mt-0.5">
                        Keep your member portal login secure
                      </p>
                    </div>

                    {passFeedback && (
                      <div
                        className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
                          passFeedback.type === 'success'
                            ? 'bg-[#3FB984]/12 text-[#3FB984] border-[#3FB984]/30'
                            : 'bg-[#F06A6A]/12 text-[#F06A6A] border-[#F06A6A]/30'
                        }`}
                      >
                        {passFeedback.type === 'success' ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                        ) : (
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        )}
                        <span>{passFeedback.text}</span>
                      </div>
                    )}

                    <div>
                      <label className="block font-semibold text-[#EDEFF3] mb-1.5">
                        New Password
                      </label>
                      <div className="relative">
                        <KeyRound className="w-3.5 h-3.5 text-[#9AA4B2] absolute left-3.5 top-3.5" />
                        <input
                          type={showPass ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete="new-password"
                          placeholder="Minimum 6 characters"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full min-h-[44px] pl-9 pr-11 py-2.5 bg-[#121419] border border-[#2A2F3A] rounded-xl text-xs text-[#EDEFF3] focus:outline-hidden focus:ring-2 focus:ring-[#5B8DEF]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPass(!showPass)}
                          aria-label="Toggle password visibility"
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[44px] flex items-center justify-center rounded-lg text-[#9AA4B2] hover:text-[#EDEFF3] cursor-pointer"
                        >
                          {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-[#EDEFF3] mb-1.5">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <Lock className="w-3.5 h-3.5 text-[#9AA4B2] absolute left-3.5 top-3.5" />
                        <input
                          type={showPass ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete="new-password"
                          placeholder="Re-enter password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full min-h-[44px] pl-9 pr-3 py-2.5 bg-[#121419] border border-[#2A2F3A] rounded-xl text-xs text-[#EDEFF3] focus:outline-hidden focus:ring-2 focus:ring-[#5B8DEF]"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={passLoading}
                      className="w-full min-h-[44px] py-2.5 px-4 bg-[#1F232C] hover:bg-[#262B36] border border-[#2A2F3A] text-[#EDEFF3] font-bold rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {passLoading ? 'Updating...' : 'Update Password'}
                    </button>
                  </form>

                  <form onSubmit={handleSendNotice} className="space-y-4 pt-5 md:pt-0 md:pl-5">
                    <div>
                      <h3 className="text-sm font-bold text-[#EDEFF3]">
                        Message Club Treasurer / Admin
                      </h3>
                      <p className="text-xs text-[#9AA4B2] mt-0.5">
                        Send bKash / Nagad / Rocket / Bank TrxID references or payment inquiries
                      </p>
                    </div>

                    <div>
                      <label className="block font-semibold text-[#EDEFF3] mb-1.5">
                        Message / Transaction Reference
                      </label>
                      <textarea
                        required
                        rows={4}
                        value={noticeMessage}
                        onChange={(e) => setNoticeMessage(e.target.value)}
                        placeholder="e.g. Sent Nov installment ৳500 via bKash / Nagad / Rocket / Bank Transfer TrxID..."
                        className="w-full px-3.5 py-2.5 bg-[#121419] border border-[#2A2F3A] rounded-xl text-xs text-[#EDEFF3] focus:outline-hidden focus:ring-2 focus:ring-[#5B8DEF]"
                      />
                    </div>

                    {noticeFeedback && (
                      <div
                        className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
                          noticeFeedback.type === 'success'
                            ? 'bg-[#3FB984]/12 text-[#3FB984] border-[#3FB984]/30'
                            : 'bg-[#F06A6A]/12 text-[#F06A6A] border-[#F06A6A]/30'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{noticeFeedback.text}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={noticeSending}
                      className="w-full min-h-[44px] py-2.5 px-4 bg-[#5B8DEF] hover:bg-[#4B7DE0] text-[#0E1014] font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{noticeSending ? 'Sending...' : 'Send Message to Admin'}</span>
                    </button>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </SpotCard>

        {/* Compact Equity Source Breakdown Donut (preserves existing portfolio breakdown) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 min-w-0">
            <ChartFrame
              title="Equity Source Breakdown"
              subtitle={`Weight ${(Math.round(equity.shareRatio * 1000) / 10)}% · Exp. −${formatBDT(equity.myExpenseAndFeeShare)}`}
              legend={equityDonutData.map((d) => ({
                key: d.key,
                label: d.name,
                color: d.color,
              }))}
              empty={equityDonutData.length === 0}
              pulseStamp={livePulse}
            >
              {(isFs) => (
                <div className={`relative w-full ${isFs ? 'h-[340px]' : 'h-[210px]'}`}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={equityDonutData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={isFs ? 82 : 58}
                        outerRadius={isFs ? 122 : 84}
                        paddingAngle={3}
                        stroke="none"
                        animationDuration={750}
                      >
                        {equityDonutData.map((entry) => (
                          <Cell key={entry.key} fill={entry.color} />
                        ))}
                      </Pie>
                      <RechartsTooltip content={<DarkChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-xs text-[#9AA4B2]">Net Equity</span>
                    <span className="text-sm font-bold text-[#EDEFF3] tabular-nums mt-0.5">
                      {formatBDT(equity.myTotalEquityBalance)}
                    </span>
                  </div>
                </div>
              )}
            </ChartFrame>
          </div>

          <SpotCard className="lg:col-span-7 p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#2A2F3A]">
              <div>
                <h3 className="text-[15px] font-semibold text-[#EDEFF3]">
                  Shareholder Pool Summary
                </h3>
                <p className="text-xs text-[#9AA4B2]">
                  Date-gated cooperative dividends &amp; personal deductions
                </p>
              </div>
              <button
                type="button"
                onClick={() => jumpToWorkspaceTab('profile')}
                className="min-h-[44px] px-3 py-1.5 rounded-lg bg-[#1F232C] border border-[#2A2F3A] text-xs font-medium text-[#EDEFF3] hover:border-[#5B8DEF] cursor-pointer"
              >
                Edit Profile
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs tabular-nums">
              <div className="rounded-xl bg-[#121419] border border-[#2A2F3A] p-3.5 space-y-1">
                <span className="text-[#9AA4B2] block">Own Principal Paid</span>
                <span className="text-lg font-bold text-[#EDEFF3]">
                  {formatBDT(equity.myPrincipalEquity)}
                </span>
                <span className="text-xs text-[#9AA4B2] block">
                  {formatBDT(equity.myOwnFinePaid)} personal late fees paid
                </span>
              </div>

              <div className="rounded-xl bg-[#121419] border border-[#2A2F3A] p-3.5 space-y-1">
                <span className="text-[#9AA4B2] block">Post-Join Pool Dividends</span>
                <span className="text-lg font-bold text-[#D6AC62]">
                  +{formatBDT(equity.myFinePoolDividend + equity.myAdmissionFeeDividend + equity.myInterestDividend)}
                </span>
                <span className="text-xs text-[#9AA4B2] block">
                  Fines +{formatBDT(equity.myFinePoolDividend)} · Fees +{formatBDT(equity.myAdmissionFeeDividend)} · Int +{formatBDT(equity.myInterestDividend)}
                </span>
              </div>

              <div className="rounded-xl bg-[#121419] border border-[#2A2F3A] p-3.5 space-y-1">
                <span className="text-[#9AA4B2] block">Post-Join Project P&amp;L</span>
                <span
                  className={`text-lg font-bold ${
                    equity.myProjectPLShare >= 0 ? 'text-[#3FB984]' : 'text-[#F06A6A]'
                  }`}
                >
                  {equity.myProjectPLShare >= 0 ? '+' : '-'}
                  {formatBDT(Math.abs(equity.myProjectPLShare))}
                </span>
                <span className="text-xs text-[#9AA4B2] block">
                  Expenses &amp; bank charges: −{formatBDT(equity.myExpenseAndFeeShare)}
                </span>
              </div>

              <div className="rounded-xl bg-[#121419] border border-[#2A2F3A] p-3.5 space-y-1">
                <span className="text-[#9AA4B2] block">Active Project Allocation</span>
                <span className="text-lg font-bold text-[#3DD6C6]">
                  {formatBDT(equity.myActiveProjectAllocation)}
                </span>
                <span className="text-xs text-[#9AA4B2] block">
                  Liquid reserve: {formatBDT(equity.myLiquidEquityBalance)}
                </span>
              </div>
            </div>
          </SpotCard>
        </section>

        <PaymentReceiptModal
          due={receiptDue}
          member={myMemberRecord}
          onClose={() => setReceiptDue(null)}
        />

        <ProofImageModal
          target={proofPreview}
          onClose={() => setProofPreview(null)}
        />
      </PageTransition>
    </div>
  );
};
