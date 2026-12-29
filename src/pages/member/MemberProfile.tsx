import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
} from 'recharts';
import { useClubData } from '../../hooks/useClubData';
import { useAuth } from '../../hooks/useAuth';
import { useLiveLocalGreeting } from '../../hooks/useLocalTimeZone';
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
import { MemberAnalyticsChart } from '../../components/MemberAnalyticsChart';
import { PaymentReceiptModal } from '../../components/PaymentReceiptModal';
import { ProofImageModal, ProofImagePreviewTarget } from '../../components/ProofImageModal';
import { MemberDocumentsCard } from '../../components/MemberDocumentsCard';
import { ShareTranchesCard } from '../../components/ShareTranchesCard';
import { PageTransition } from '../../components/ui/MotionPrimitives';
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
  QrCode,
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
  Wallet,
  Coins,
  TrendingUp,
} from 'lucide-react';

type WorkspaceTab = 'billing' | 'insights' | 'profile' | 'security';

interface EquityDonutDatum {
  name: string;
  value: number;
  color: string;
}

const EquityDonutTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; payload?: EquityDonutDatum }>;
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  return (
    <div className="rounded-xl border border-[#233452] bg-[#0B1220] px-3 py-2 shadow-lg text-xs">
      <p className="font-semibold text-white">{item.name}</p>
      <p className="font-mono font-bold text-[#38BDF8] tabular-nums mt-0.5">
        {formatBDT(Number(item.value || 0))}
      </p>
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
    totalClubFineCollected,
    totalAdmissionFees,
    totalClubExpenses,
    totalBankCharges,
    totalBankInterest,
    activeProjectsCapital,
    realizedProjectNetPL,
    clubProjects,
    isLoading,
    updateMyMemberProfile,
    logMemberActivity,
  } = useClubData();
  const greetingInfo = useLiveLocalGreeting();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('billing');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [activeSliceIndex, setActiveSliceIndex] = useState<number | null>(null);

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

  const recentDues = useMemo(
    () => [...myDues].sort((a, b) => b.year - a.year || b.month - a.month).slice(0, 6),
    [myDues]
  );

  const jumpToWorkspaceTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    const el = document.getElementById('shareholder-account-tabs');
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
      <PageTransition className="space-y-5">
        <ClubFundOverviewBand highlights={publicClubHighlights} />
        <div className="surface-card max-w-lg mx-auto py-10 px-6 rounded-2xl text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center">
            <User className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#0F1B33] dark:text-white">
              {isLoading ? 'Loading Member Account...' : 'Signed In Without Share Profile'}
            </h2>
            <p className="text-xs text-[#4E5E78] dark:text-[#9BB0CD] mt-1">
              {isLoading
                ? `Fetching ledger records for ${user?.email || 'your account'}...`
                : `Signed in as ${user?.email || 'Club Member'}. You can explore the full club landing page, projects, and directory directly.`}
            </p>
          </div>
          {!isLoading && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <Link
                to="/"
                className="px-4 py-2 text-xs font-bold rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white transition-colors"
              >
                Open Club Home
              </Link>
              <Link
                to={canAccessAdmin ? '/admin/dashboard' : '/members'}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B33] dark:text-slate-100 transition-colors"
              >
                {canAccessAdmin ? 'Admin Console' : 'Member Directory'}
              </Link>
            </div>
          )}
        </div>
      </PageTransition>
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
          Math.min(100, Math.round((Math.max(0, equity.myLiquidEquityBalance) / equity.myTotalEquityBalance) * 100))
        )
      : 100;
  const projectSharePct = Math.max(0, 100 - liquidSharePct);

  const equityDonutData: EquityDonutDatum[] = [
    {
      name: 'Principal Deposited',
      value: Math.max(0, equity.myPrincipalEquity),
      color: '#1D4ED8',
    },
    {
      name: 'Fine Pool Dividend',
      value: Math.max(0, equity.myFinePoolDividend),
      color: '#38BDF8',
    },
    {
      name: 'Entry Fee Dividend',
      value: Math.max(0, equity.myAdmissionFeeDividend),
      color: '#D6AC62',
    },
    {
      name: 'Interest & Project Gain',
      value: Math.max(0, equity.myInterestDividend + equity.myProjectPLShare),
      color: '#10B981',
    },
  ].filter((d) => d.value > 0);

  if (equityDonutData.length === 0) {
    equityDonutData.push({ name: 'Principal Deposited', value: Math.max(1, equity.myPrincipalEquity), color: '#1D4ED8' });
  }

  const hoveredSlice =
    activeSliceIndex !== null ? equityDonutData[activeSliceIndex] || null : null;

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

  return (
    <PageTransition className="space-y-5">
      {/* 1. FIRST ON PAGE: Watch + Total Club Taka + #1 Top Contributor */}
      <ClubFundOverviewBand
        highlights={publicClubHighlights}
        currentMemberId={myMemberRecord.id}
      />

      {/* 2. Contextual Birthday Celebrations */}
      <PersonalBirthdayWishCard member={myMemberRecord} />
      <MemberUpcomingBirthdayCard />

      {/* 3. HERO SHAREHOLDER EQUITY & COHORT PORTFOLIO BENTO (Mercury / Carta Aesthetic) */}
      <section
        aria-label="Shareholder Portfolio Summary"
        className="surface-card rounded-2xl overflow-hidden"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#DFE6F0] dark:divide-[#233452]">
          {/* Left 7 Cols: Net Equity Headline + Capital Allocation Track + Cohort Gate */}
          <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#0369A1] dark:text-[#38BDF8]">
                    Net Shareholder Equity · {myShares} {myShares > 1 ? 'Shares' : 'Share'}
                  </span>
                  <StatusBadge status={myFinancialSummary.currentStatus} size="sm" />
                </div>
                <div className="mt-2 flex flex-wrap items-baseline gap-3">
                  <span className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums tracking-tight text-[#0F1B33] dark:text-white">
                    {formatBDT(equity.myTotalEquityBalance)}
                  </span>
                  <span
                    className={`text-xs font-mono font-bold tabular-nums ${
                      equity.myNetCommonPoolAdjustment >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {equity.myNetCommonPoolAdjustment >= 0 ? '+' : '-'}
                    {formatBDT(Math.abs(equity.myNetCommonPoolAdjustment))} post-join pool net
                  </span>
                </div>
                <p className="text-xs text-[#4E5E78] dark:text-[#9BB0CD] mt-1 font-mono tabular-nums">
                  Own Principal: <strong className="text-[#0F1B33] dark:text-slate-100">{formatBDT(equity.myPrincipalEquity)}</strong>
                  {' · '}Rate: {formatBDT(myFinancialSummary.monthlyContribution)}/mo
                  {myFinancialSummary.lastPaymentDate
                    ? ` · Last paid ${formatDate(myFinancialSummary.lastPaymentDate)}`
                    : ''}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to="/member/projects"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F1B33] hover:bg-[#18294A] dark:bg-[#1D4ED8] dark:hover:bg-[#1E40AF] text-xs font-bold text-white transition-colors whitespace-nowrap"
                >
                  <Briefcase className="w-3.5 h-3.5 text-[#F0C56E]" />
                  <span>Projects ({clubProjects.length})</span>
                </Link>
                <Link
                  to="/member/payment-history"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] hover:bg-[#E2E9F5] dark:hover:bg-[#1E2F4D] border border-[#DFE6F0] dark:border-[#233452] text-xs font-bold text-[#1D4ED8] dark:text-[#60A5FA] transition-colors whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Full Ledger</span>
                </Link>
              </div>
            </div>

            {/* Liquid Cash vs Active Project Capital Stacked Track */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                <span className="font-semibold text-[#0F1B33] dark:text-slate-200">
                  Liquid Reserve {liquidSharePct}% ({formatBDT(equity.myLiquidEquityBalance)})
                </span>
                <span className="font-semibold text-[#92600A] dark:text-[#F0C56E]">
                  Active Projects {projectSharePct}% ({formatBDT(equity.myActiveProjectAllocation)})
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#EFF3F9] dark:bg-[#17243C] overflow-hidden flex">
                <div
                  style={{ width: `${liquidSharePct}%` }}
                  className="h-full bg-[#1D4ED8] transition-all duration-500"
                />
                {projectSharePct > 0 && (
                  <div
                    style={{ width: `${projectSharePct}%` }}
                    className="h-full bg-[#D6AC62] transition-all duration-500"
                  />
                )}
              </div>
            </div>

            {/* Join-Date Cohort Eligibility Bar */}
            <div className="rounded-xl bg-[#EFF3F9]/85 dark:bg-[#17243C]/85 border border-[#DFE6F0] dark:border-[#233452] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-[#0369A1] dark:text-[#38BDF8] shrink-0" />
                <span className="text-[#0F1B33] dark:text-slate-200 font-medium">
                  Cohort Share Window: Since <strong className="font-mono">{formatDate(equity.memberJoinDate)}</strong>
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#4E5E78] dark:text-[#9BB0CD] tabular-nums">
                {equity.hasShareIncrease ? (
                  <span className="text-[#92600A] dark:text-[#F0C56E] font-semibold">
                    +{equity.totalIncreasedShares} added {equity.latestIncreaseDate ? formatDate(equity.latestIncreaseDate) : ''} · prior P&amp;L excluded
                  </span>
                ) : equity.excludedProjectsCount > 0 ? (
                  <span className="text-[#92600A] dark:text-[#F0C56E] font-semibold">
                    {equity.excludedProjectsCount} pre-join project{equity.excludedProjectsCount > 1 ? 's' : ''} excluded
                  </span>
                ) : (
                  <span>{equity.eligibleProjectsCount} eligible club projects · Full cohort parity</span>
                )}
              </span>
            </div>
          </div>

          {/* Right 5 Cols: Digital Recharts Equity Mix Donut */}
          <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-3 min-w-0 bg-[#EFF3F9]/35 dark:bg-[#0D172B]/55">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#0F1B33] dark:text-white">
                  Equity Source Breakdown
                </h2>
                <p className="text-[11px] text-[#4E5E78] dark:text-[#9BB0CD]">
                  Gross share sources{equity.myExpenseAndFeeShare > 0 ? ` · Exp. −${formatBDT(equity.myExpenseAndFeeShare)}` : ''}
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums">
                {Math.round(equity.shareRatio * 1000) / 10}% weight
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <div className="sm:col-span-6 h-44 relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={equityDonutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={68}
                      paddingAngle={3}
                      stroke="none"
                      onMouseEnter={(_, idx) => setActiveSliceIndex(idx)}
                      onMouseLeave={() => setActiveSliceIndex(null)}
                    >
                      {equityDonutData.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={entry.color}
                          opacity={activeSliceIndex === null || activeSliceIndex === idx ? 1 : 0.45}
                        />
                      ))}
                    </Pie>
                    <RechartsTooltip content={<EquityDonutTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                  <span className="text-[10px] font-medium text-[#4E5E78] dark:text-[#9BB0CD] truncate max-w-[90px]">
                    {hoveredSlice ? hoveredSlice.name.split(' ')[0] : 'Net Equity'}
                  </span>
                  <span className="text-xs font-extrabold font-mono text-[#0F1B33] dark:text-white tabular-nums">
                    {formatBDT(hoveredSlice ? hoveredSlice.value : equity.myTotalEquityBalance)}
                  </span>
                </div>
              </div>

              <div className="sm:col-span-6 space-y-2 text-xs">
                {equityDonutData.map((d, idx) => (
                  <div
                    key={d.name}
                    onMouseEnter={() => setActiveSliceIndex(idx)}
                    onMouseLeave={() => setActiveSliceIndex(null)}
                    className="flex items-center justify-between gap-2 cursor-default"
                  >
                    <span className="flex items-center gap-1.5 text-[#4E5E78] dark:text-[#9BB0CD] truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: d.color }}
                      />
                      <span className="truncate">{d.name}</span>
                    </span>
                    <span className="font-mono font-bold text-[#0F1B33] dark:text-slate-100 tabular-nums shrink-0">
                      {formatBDT(d.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. 4 Concise Shareholder KPI Tiles */}
      <section aria-label="Key Financial Breakdown" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 font-mono tabular-nums">
        <div className="surface-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-sans font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
              Own Principal Paid
            </span>
            <Wallet className="w-4 h-4 text-[#0369A1] dark:text-[#38BDF8]" />
          </div>
          <div className="text-xl font-extrabold text-[#0F1B33] dark:text-white">
            {formatBDT(equity.myPrincipalEquity)}
          </div>
          <p className="text-[11px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] truncate">
            {formatBDT(equity.myOwnFinePaid)} paid in personal late fees
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-sans font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
              Post-Join Pool Dividends
            </span>
            <Coins className="w-4 h-4 text-[#D6AC62]" />
          </div>
          <div className="text-xl font-extrabold text-[#92600A] dark:text-[#F0C56E]">
            +{formatBDT(equity.myFinePoolDividend + equity.myAdmissionFeeDividend + equity.myInterestDividend)}
          </div>
          <p className="text-[11px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] truncate">
            {myMemberRecord.status === 'inactive'
              ? 'Inactive: no interest/profit added; expenses deducted'
              : `Fines +${formatBDT(equity.myFinePoolDividend)} · Fees +${formatBDT(equity.myAdmissionFeeDividend)} · Int +${formatBDT(equity.myInterestDividend)}`}
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-sans font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
              Post-Join Project P&amp;L − Exp
            </span>
            <TrendingUp
              className={`w-4 h-4 ${
                equity.myProjectPLShare - equity.myExpenseAndFeeShare >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            />
          </div>
          <div
            className={`text-xl font-extrabold ${
              equity.myProjectPLShare - equity.myExpenseAndFeeShare >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {equity.myProjectPLShare - equity.myExpenseAndFeeShare >= 0 ? '+' : '-'}
            {formatBDT(Math.abs(equity.myProjectPLShare - equity.myExpenseAndFeeShare))}
          </div>
          <p className="text-[11px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] truncate">
            P&amp;L {equity.myProjectPLShare >= 0 ? '+' : '-'}
            {formatBDT(Math.abs(equity.myProjectPLShare))} · Exp -{formatBDT(equity.myExpenseAndFeeShare)}
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-sans font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
              Monthly Dues Balance
            </span>
            <CheckCircle2
              className={`w-4 h-4 ${
                myFinancialSummary.totalOutstanding > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            />
          </div>
          <div
            className={`text-xl font-extrabold ${
              myFinancialSummary.totalOutstanding > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-[#0F1B33] dark:text-white'
            }`}
          >
            {formatBDT(myFinancialSummary.totalOutstanding)}
          </div>
          <p className="text-[11px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] truncate">
            {paidProgress}% settled · {myFinancialSummary.unpaidMonthsCount} cycles open
          </p>
        </div>
      </section>

      {/* 4B. Share & Name Ownership History Timeline */}
      <ShareTranchesCard
        equity={equity}
        totalShares={myShares}
        memberStatus={myMemberRecord.status}
      />

      {/* 5. ORGANISED 12-COL SPLIT WORKSPACE: Shareholder Identity + Tabbed Ledger Hub */}
      <section
        aria-label="Member Profile and Account Workspace"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
      >
        {/* Left 4 Cols: Shareholder Identity Card */}
        <aside className="lg:col-span-4 surface-card rounded-2xl overflow-hidden min-w-0">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#0F1B33] via-[#1D4ED8] to-[#D6AC62]" />

          <div className="p-5 space-y-5">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[#EFF3F9] dark:bg-[#17243C] ring-2 ring-[#D6AC62]/70 flex items-center justify-center text-[#1D4ED8] dark:text-[#60A5FA] font-extrabold text-xl shrink-0">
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

              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-[11px] font-semibold text-[#0369A1] dark:text-[#38BDF8] truncate">
                  {greetingInfo.celestialEmoji} {greetingInfo.greeting}, {firstName}
                </p>
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F1B33] dark:text-white leading-snug truncate">
                  {myMemberRecord.full_name}
                </h1>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono">
                  <span className="font-bold text-[#92600A] dark:text-[#F0C56E]">
                    {myMemberRecord.member_code}
                  </span>
                  <span className="text-[#CBD5E1] dark:text-white/25" aria-hidden="true">·</span>
                  <span className="font-semibold text-[#4E5E78] dark:text-[#9BB0CD] truncate">
                    {myMemberRecord.designation || 'Member'}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to={`/members/${encodeURIComponent(myMemberRecord.member_code)}`}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] hover:bg-[#E2E9F5] dark:hover:bg-[#1E2F4D] border border-[#DFE6F0] dark:border-[#233452] text-xs font-bold text-[#0F1B33] dark:text-white transition-colors whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                <span>ID &amp; QR</span>
              </Link>
              <Link
                to="/member/payment-history"
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] hover:bg-[#E2E9F5] dark:hover:bg-[#1E2F4D] border border-[#DFE6F0] dark:border-[#233452] text-xs font-bold text-[#0F1B33] dark:text-white transition-colors whitespace-nowrap"
              >
                <Receipt className="w-3.5 h-3.5 text-[#D6AC62]" />
                <span>Full Ledger</span>
              </Link>
            </div>

            <div className="divide-y divide-[#DFE6F0] dark:divide-[#233452] border-y border-[#DFE6F0] dark:border-[#233452] text-xs">
              {myMemberRecord.father_name && (
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[#4E5E78] dark:text-[#9BB0CD] flex items-center gap-1.5 shrink-0">
                    <User className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                    <span>Father</span>
                  </span>
                  <span className="font-semibold text-[#0F1B33] dark:text-slate-100 truncate">
                    {myMemberRecord.father_name}
                  </span>
                </div>
              )}

              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#4E5E78] dark:text-[#9BB0CD] flex items-center gap-1.5 shrink-0">
                  <Phone className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                  <span>Phone</span>
                </span>
                <span className="font-mono font-semibold text-[#0F1B33] dark:text-slate-100 tabular-nums truncate">
                  {myMemberRecord.phone || '—'}
                </span>
              </div>

              {myMemberRecord.email && (
                <div className="py-2.5 flex items-center justify-between gap-3 min-w-0">
                  <span className="text-[#4E5E78] dark:text-[#9BB0CD] flex items-center gap-1.5 shrink-0">
                    <Mail className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                    <span>Email</span>
                  </span>
                  <span className="font-medium text-[#0F1B33] dark:text-slate-100 truncate min-w-0">
                    {myMemberRecord.email}
                  </span>
                </div>
              )}

              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#4E5E78] dark:text-[#9BB0CD] flex items-center gap-1.5 shrink-0">
                  <Calendar className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                  <span>Joined</span>
                </span>
                <span className="font-mono font-semibold text-[#0F1B33] dark:text-slate-100 tabular-nums truncate">
                  {formatDate(myMemberRecord.join_date)} · {myShares} {myShares > 1 ? 'sh' : 'sh'}
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#4E5E78] dark:text-[#9BB0CD] flex items-center gap-1.5 shrink-0">
                  <Droplets className="w-3.5 h-3.5 text-rose-500" />
                  <span>Blood Group</span>
                </span>
                <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                  {myMemberRecord.blood_group || 'Not set'}
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#4E5E78] dark:text-[#9BB0CD] flex items-center gap-1.5 shrink-0">
                  <Cake className="w-3.5 h-3.5 text-[#D6AC62]" />
                  <span>Birth Date</span>
                </span>
                <span
                  title="Private — visible only to you & admins"
                  className="font-mono font-semibold text-[#0F1B33] dark:text-slate-100 inline-flex items-center gap-1.5 truncate"
                >
                  <span>
                    {myMemberRecord.date_of_birth
                      ? formatDate(myMemberRecord.date_of_birth)
                      : 'Not set'}
                  </span>
                  <Lock className="w-3 h-3 text-[#4E5E78] dark:text-[#9BB0CD] shrink-0" />
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#4E5E78] dark:text-[#9BB0CD] flex items-center gap-1.5 shrink-0">
                  <Facebook className="w-3.5 h-3.5 text-[#1877F2] dark:text-[#60A5FA]" />
                  <span>Facebook</span>
                </span>
                {safeFacebookHref ? (
                  <a
                    href={safeFacebookHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-[#1877F2] dark:text-[#60A5FA] hover:underline truncate"
                  >
                    {formatFacebookHandle(safeFacebookHref)}
                  </a>
                ) : (
                  <span className="text-[#4E5E78] dark:text-[#9BB0CD]">Not linked</span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => jumpToWorkspaceTab('profile')}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F1B33] hover:bg-[#18294A] dark:bg-[#1D4ED8] dark:hover:bg-[#1E40AF] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Contact &amp; Social Info</span>
            </button>
          </div>
        </aside>

        {/* Right 8 Cols: Clean Tabbed Account & Analytics Workspace */}
        <div
          id="shareholder-account-tabs"
          className="lg:col-span-8 surface-card rounded-2xl overflow-hidden min-w-0"
        >
          <div className="px-4 sm:px-5 border-b border-[#DFE6F0] dark:border-[#233452] flex items-center gap-1 max-w-full overflow-x-auto">
            {(
              [
                { id: 'billing', label: 'Recent Billing' },
                { id: 'insights', label: `Analytics & Notices (${announcements.length})` },
                { id: 'profile', label: 'Profile & Docs' },
                { id: 'security', label: 'Password & Message Admin' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-3.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'border-[#1D4ED8] text-[#1D4ED8] dark:border-[#60A5FA] dark:text-[#60A5FA]'
                    : 'border-transparent text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B33] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'billing' && (
            <div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#EFF3F9] dark:bg-[#17243C] text-[#4E5E78] dark:text-[#9BB0CD] border-b border-[#DFE6F0] dark:border-[#233452]">
                    <tr>
                      <th className="py-3 px-5 font-semibold whitespace-nowrap">Period &amp; Payment</th>
                      <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Billed</th>
                      <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Paid</th>
                      <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Due</th>
                      <th className="py-3 px-4 font-semibold text-center whitespace-nowrap">Status</th>
                      <th className="py-3 px-5 font-semibold text-right whitespace-nowrap">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFE6F0] dark:divide-[#233452]">
                    {recentDues.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-[#4E5E78] dark:text-[#9BB0CD]">
                          No billing records available.
                        </td>
                      </tr>
                    ) : (
                      recentDues.map((d) => {
                        const bd = calculateDueBreakdown(d, myMemberRecord.shares_count);
                        const methodLabel = bd.totalPaid > 0 ? resolvePaymentMethod(d) : null;
                        return (
                          <tr
                            key={d.id}
                            className="hover:bg-[#EFF3F9]/60 dark:hover:bg-[#17243C]/60 transition-colors"
                          >
                            <td className="py-3.5 px-5 whitespace-nowrap">
                              <span className="font-bold text-[#0F1B33] dark:text-white block">
                                {getMonthName(d.month)} {d.year}
                              </span>
                              <span className="text-[11px] font-mono text-[#4E5E78] dark:text-[#9BB0CD] block mt-0.5 tabular-nums">
                                {d.paid_at ? formatDate(d.paid_at) : 'Unpaid cycle'}
                                {methodLabel ? ` · ${methodLabel}` : ''}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                              <span className="text-[#0F1B33] dark:text-slate-200 font-semibold block">
                                {formatBDT(bd.principalDue)}
                              </span>
                              {bd.fineDue > 0 && (
                                <span className="text-[10px] text-[#92600A] dark:text-[#F0C56E] block">
                                  Fine: {formatBDT(bd.fineDue)}
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-[#0369A1] dark:text-[#38BDF8] whitespace-nowrap">
                              {formatBDT(bd.totalPaid)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400 whitespace-nowrap">
                              {bd.totalOutstanding > 0 ? formatBDT(bd.totalOutstanding) : '—'}
                            </td>
                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                              <StatusBadge status={d.status} size="sm" />
                            </td>
                            <td className="py-3.5 px-5 text-right whitespace-nowrap">
                              {bd.totalPaid > 0 || d.proof_image_url ? (
                                <div className="flex items-center justify-end gap-1.5">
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
                                      className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center text-[#92600A] dark:text-[#F0C56E] hover:bg-[#D6AC62]/15 rounded-lg cursor-pointer"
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
                                        className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 dark:hover:bg-[#60A5FA]/15 rounded-lg cursor-pointer"
                                        title="Download Receipt Image (PNG)"
                                      >
                                        <ImageDown className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setReceiptDue(d)}
                                        className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center text-[#0369A1] dark:text-[#38BDF8] hover:bg-[#0369A1]/10 dark:hover:bg-[#38BDF8]/15 rounded-lg cursor-pointer"
                                        title="Preview / Print Official Receipt"
                                      >
                                        <Receipt className="w-4 h-4" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              ) : (
                                <span className="text-[#4E5E78] dark:text-slate-500">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="px-4 sm:px-5 py-3.5 border-t border-[#DFE6F0] dark:border-[#233452] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#4E5E78] dark:text-[#9BB0CD]">
                  Showing latest {recentDues.length} billing cycles
                </span>
                <Link
                  to="/member/payment-history"
                  className="inline-flex items-center gap-1 font-bold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                >
                  <span>Open Full History</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}

          {activeTab === 'insights' && (
            <div className="p-4 sm:p-6 space-y-6">
              <MemberAnalyticsChart
                member={myMemberRecord}
                ledger={myDues}
                summary={myFinancialSummary}
              />

              <div className="border-t border-[#DFE6F0] dark:border-[#233452] pt-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Megaphone className="w-4 h-4 text-[#D6AC62]" />
                    <h3 className="text-sm font-extrabold text-[#0F1B33] dark:text-white">
                      Club Announcements
                    </h3>
                  </div>
                  <span className="text-xs font-mono text-[#4E5E78] dark:text-[#9BB0CD] tabular-nums">
                    {announcements.length} bulletins
                  </span>
                </div>

                {announcements.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#4E5E78] dark:text-[#9BB0CD] border-y border-[#DFE6F0] dark:border-[#233452]">
                    No announcements published yet.
                  </div>
                ) : (
                  <div className="divide-y divide-[#DFE6F0] dark:divide-[#233452] border-y border-[#DFE6F0] dark:border-[#233452]">
                    {announcements.slice(0, 8).map((ann) => (
                      <article key={ann.id} className="py-3.5 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                          <span className="font-bold text-[#92600A] dark:text-[#F0C56E] uppercase">
                            {ann.category}
                          </span>
                          <span className="text-[#4E5E78] dark:text-[#9BB0CD] tabular-nums">
                            {formatDate(ann.created_at)}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-[#0F1B33] dark:text-white">
                          {ann.title}
                        </h4>
                        <p className="text-xs text-[#4E5E78] dark:text-slate-300 leading-relaxed whitespace-pre-line">
                          {ann.body}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="p-4 sm:p-6 space-y-6">
              <form onSubmit={handleUpdatePersonalProfile} className="space-y-4 text-xs">
                <div>
                  <h3 className="text-sm font-extrabold text-[#0F1B33] dark:text-white">
                    Update Personal Contact &amp; Social Info
                  </h3>
                  <p className="text-xs text-[#4E5E78] dark:text-[#9BB0CD] mt-0.5">
                    Phone, Blood Group &amp; Facebook ID appear on the club directory. Birth date remains private.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1.5">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="+880 17XX-XXXXXX"
                      className="w-full px-3.5 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono text-xs text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                      <Droplets className="w-3.5 h-3.5 text-rose-500" />
                      <span>Blood Group (Public)</span>
                    </label>
                    <select
                      value={bloodGroupInput}
                      onChange={(e) => setBloodGroupInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono text-xs text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8] cursor-pointer"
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
                    <label className="font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                      <Facebook className="w-3.5 h-3.5 text-[#1877F2] dark:text-[#60A5FA]" />
                      <span>Facebook ID / Profile Link</span>
                    </label>
                    <input
                      type="text"
                      value={facebookInput}
                      onChange={(e) => setFacebookInput(e.target.value)}
                      placeholder="e.g. tanvir.khan or URL"
                      className="w-full px-3.5 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-xs text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-[#D6AC62]" />
                      <span>Date of Birth (Private)</span>
                    </label>
                    <input
                      type="date"
                      value={dobInput}
                      onChange={(e) => setDobInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl font-mono text-xs text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>
                </div>

                {profileFeedback && (
                  <div
                    className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                      profileFeedback.type === 'success'
                        ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] border border-[#1D4ED8]/25'
                        : 'bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300'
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
                    className="w-full sm:w-auto min-h-[42px] px-5 py-2.5 bg-[#0F1B33] hover:bg-[#18294A] dark:bg-[#1D4ED8] dark:hover:bg-[#1E40AF] text-white font-bold rounded-xl text-xs cursor-pointer disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    {profileSaving ? 'Saving Profile...' : 'Save Personal Info'}
                  </button>
                </div>
              </form>

              <div className="pt-6 border-t border-[#DFE6F0] dark:border-[#233452]">
                <MemberDocumentsCard
                  memberId={myMemberRecord.id}
                  memberName={myMemberRecord.full_name}
                  uploadedBy={user?.id || null}
                  readOnly
                />
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs divide-y md:divide-y-0 md:divide-x divide-[#DFE6F0] dark:divide-[#233452]">
              <form onSubmit={handleChangePassword} className="space-y-4 md:pr-4">
                <div>
                  <h3 className="text-sm font-extrabold text-[#0F1B33] dark:text-white">
                    Update Portal Password
                  </h3>
                  <p className="text-xs text-[#4E5E78] dark:text-[#9BB0CD] mt-0.5">
                    Keep your member portal login secure
                  </p>
                </div>

                {passFeedback && (
                  <div
                    className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                      passFeedback.type === 'success'
                        ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] border border-[#1D4ED8]/25 dark:border-[#60A5FA]/35'
                        : 'bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300'
                    }`}
                  >
                    {passFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                    )}
                    <span>{passFeedback.text}</span>
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1.5">
                    New Password
                  </label>
                  <div className="relative">
                    <KeyRound className="w-3.5 h-3.5 text-[#4E5E78] absolute left-3.5 top-3" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      placeholder="Minimum 6 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full pl-9 pr-10 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-xs text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      aria-label="Toggle password visibility"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#4E5E78] hover:text-[#0F1B33] dark:hover:text-white cursor-pointer"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1.5">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-[#4E5E78] absolute left-3.5 top-3" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-xs text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={passLoading}
                  className="w-full min-h-[42px] py-2.5 px-4 bg-[#0F1B33] hover:bg-[#18294A] dark:bg-[#1D4ED8] dark:hover:bg-[#1E40AF] text-white font-bold rounded-xl shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {passLoading ? 'Updating...' : 'Update Password'}
                </button>
              </form>

              <form onSubmit={handleSendNotice} className="space-y-4 pt-5 md:pt-0 md:pl-4">
                <div>
                  <h3 className="text-sm font-extrabold text-[#0F1B33] dark:text-white">
                    Message Club Treasurer / Admin
                  </h3>
                  <p className="text-xs text-[#4E5E78] dark:text-[#9BB0CD] mt-0.5">
                    Send bKash / Nagad / Rocket / Bank TrxID references or payment inquiries
                  </p>
                </div>

                <div>
                  <label className="block font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1.5">
                    Message / Transaction Reference
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={noticeMessage}
                    onChange={(e) => setNoticeMessage(e.target.value)}
                    placeholder="e.g. Sent Nov installment ৳500 via bKash / Nagad / Rocket / Bank Transfer TrxID..."
                    className="w-full px-3.5 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-xs text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>

                {noticeFeedback && (
                  <div
                    className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                      noticeFeedback.type === 'success'
                        ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] border border-[#1D4ED8]/25'
                        : 'bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{noticeFeedback.text}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={noticeSending}
                  className="w-full py-2.5 px-4 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{noticeSending ? 'Sending...' : 'Send Message to Admin'}</span>
                </button>
              </form>
            </div>
          )}
        </div>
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
  );
};
