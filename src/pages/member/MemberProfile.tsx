import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useClubData } from '../../hooks/useClubData';
import { useAuth } from '../../hooks/useAuth';
import { useLiveLocalGreeting } from '../../hooks/useLocalTimeZone';
import { formatBDT, formatDate, getMonthName } from '../../utils/formatters';
import { calculateDueBreakdown, computeMemberShareEquity } from '../../utils/fineCalculator';
import { BLOOD_GROUPS } from '../../utils/birthdayUtils';
import { formatFacebookHandle, getSafeFacebookHref, normalizeFacebookInput } from '../../utils/socialUtils';
import { StatusBadge } from '../../components/StatusBadge';
import { ClubFundOverviewBand } from '../../components/ClubFundOverviewBand';
import { PersonalBirthdayWishCard } from '../../components/PersonalBirthdayWishCard';
import { MemberUpcomingBirthdayCard } from '../../components/MemberUpcomingBirthdayCard';
import { MemberAnalyticsChart } from '../../components/MemberAnalyticsChart';
import { PaymentReceiptModal } from '../../components/PaymentReceiptModal';
import { ProofImageModal, ProofImagePreviewTarget } from '../../components/ProofImageModal';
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
} from 'lucide-react';

type MarketplaceTab = 'billing' | 'insights' | 'profile' | 'security';

export const MemberProfile: React.FC = () => {
  const { user, canAccessAdmin, updatePassword } = useAuth();
  const {
    myMemberRecord,
    myFinancialSummary,
    myDues,
    publicClubHighlights,
    announcements,
    totalClubFineCollected,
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

  const [activeTab, setActiveTab] = useState<MarketplaceTab>('billing');
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Change password state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [passLoading, setPassLoading] = useState(false);
  const [passFeedback, setPassFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Personal Profile (Phone, Private DOB, Public Blood Group, Facebook) & Treasurer Notice state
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

  const recentDues = [...myDues]
    .sort((a, b) => b.year - a.year || b.month - a.month)
    .slice(0, 6);

  const jumpToWorkspaceTab = (tab: MarketplaceTab) => {
    setActiveTab(tab);
    const el = document.getElementById('marketplace-account-tabs');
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
      setPassFeedback({ type: 'error', text: 'দুটি পাসওয়ার্ড একরকম হয়নি। অনুগ্রহ করে আবার লিখুন।' });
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
          title: 'পাসওয়ার্ড পরিবর্তন',
          message: `${myMemberRecord.full_name} (${myMemberRecord.member_code}) তার পোর্টাল পাসওয়ার্ড পরিবর্তন করেছেন।`,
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
        text: 'আপনার প্রোফাইল তথ্য (ফোন, জন্মতারিখ, রক্তের গ্রুপ ও Facebook ID) সফলভাবে আপডেট হয়েছে।',
      });
    } else {
      setProfileFeedback({
        type: 'error',
        text: res.error || 'প্রোফাইল তথ্য আপডেট ব্যর্থ হয়েছে।',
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
      text: 'আপনার বার্তাটি সফলভাবে কোষাধ্যক্ষ / অ্যাডমিন ড্যাশবোর্ডে পাঠানো হয়েছে!',
    });
  };

  if (!myMemberRecord) {
    return (
      <PageTransition className="space-y-5">
        <ClubFundOverviewBand highlights={publicClubHighlights} />
        <div className="surface-card max-w-lg mx-auto py-10 px-6 rounded-3xl text-center space-y-4">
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
  const equity = computeMemberShareEquity({
    memberPrincipalPaid: myFinancialSummary.totalPaid,
    memberOwnFinePaid: myFinancialSummary.totalFinePaid,
    memberShares: myShares,
    memberStatus: myMemberRecord.status,
    totalActiveShares: totalActiveSharesSafe,
    totalFineCollected: totalClubFineCollected,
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

      {/* 2. Contextual Birthday Celebrations (2 Days Prior -> Birthday) */}
      <PersonalBirthdayWishCard member={myMemberRecord} />
      <MemberUpcomingBirthdayCard />

      {/* 3. Organised Marketplace Profile & Account Workspace */}
      <section
        aria-label="Member Profile and Marketplace Workspace"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
      >
        {/* Left 4 Cols: Clean Marketplace Member Profile Card */}
        <aside className="lg:col-span-4 surface-card rounded-2xl overflow-hidden min-w-0">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#0F1B33] via-[#1D4ED8] to-[#D6AC62]" />

          <div className="p-4 sm:p-6 space-y-5">
            {/* Avatar & Identity Header */}
            <div className="flex items-start gap-3.5 sm:gap-4 min-w-0">
              <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl overflow-hidden bg-[#EFF3F9] dark:bg-[#17243C] ring-2 ring-[#D6AC62]/70 flex items-center justify-center text-[#1D4ED8] dark:text-[#60A5FA] font-extrabold text-xl shrink-0">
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
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono">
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

            {/* Quick Marketplace Profile Links */}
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
                <span>Payment Ledger</span>
              </Link>
            </div>

            {/* Hairline Profile Details */}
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
                  {formatDate(myMemberRecord.join_date)} · {myMemberRecord.shares_count}{' '}
                  {myMemberRecord.shares_count > 1 ? 'shares' : 'share'}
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
              <span>Edit Profile &amp; Social Info</span>
            </button>
          </div>
        </aside>

        {/* Right 8 Cols: Marketplace Financial Summary + Tabbed Account Hub */}
        <div className="lg:col-span-8 space-y-5 min-w-0">
          {/* Personal Account Wallet Card */}
          <div className="surface-card rounded-2xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0F1B33] dark:text-white">
                    My Contribution Overview
                  </h2>
                  <StatusBadge status={myFinancialSummary.currentStatus} size="sm" />
                </div>
                <p className="text-xs text-[#4E5E78] dark:text-[#9BB0CD] mt-0.5 font-mono tabular-nums">
                  Rate: {formatBDT(myFinancialSummary.monthlyContribution)}/mo · Last paid:{' '}
                  {myFinancialSummary.lastPaymentDate
                    ? formatDate(myFinancialSummary.lastPaymentDate)
                    : 'None'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  to="/member/projects"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F1B33] hover:bg-[#18294A] dark:bg-[#1D4ED8] dark:hover:bg-[#1E40AF] text-xs font-bold text-white transition-colors whitespace-nowrap"
                >
                  <Briefcase className="w-3.5 h-3.5 text-[#F0C56E]" />
                  <span>Projects ({clubProjects.length})</span>
                </Link>
                <Link
                  to="/member/payment-history"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] hover:bg-[#E2E9F5] dark:hover:bg-[#1E2F4D] border border-[#DFE6F0] dark:border-[#233452] text-xs font-bold text-[#1D4ED8] dark:text-[#60A5FA] transition-colors whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Full Ledger</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Clean 3-Stat Marketplace Summary Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#DFE6F0] dark:divide-[#233452] border-y border-[#DFE6F0] dark:border-[#233452] py-3.5 gap-3 sm:gap-0">
              <div className="sm:pr-4">
                <span className="text-xs font-medium text-[#4E5E78] dark:text-[#9BB0CD] block">
                  My Principal Equity (নিজস্ব মূল জমা)
                </span>
                <span className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-[#0369A1] dark:text-[#38BDF8] block mt-0.5">
                  {formatBDT(equity.myPrincipalEquity)}
                </span>
                <span className="text-[11px] font-mono text-[#4E5E78] dark:text-[#9BB0CD] tabular-nums block mt-0.5">
                  Cash paid {formatBDT(equity.myTotalCashPaid)} ({formatBDT(equity.myOwnFinePaid)} fine → shared pool)
                </span>
              </div>

              <div className="pt-3 sm:pt-0 sm:px-4">
                <span className="text-xs font-medium text-[#4E5E78] dark:text-[#9BB0CD] block">
                  Net Share Equity ({myShares} sh)
                </span>
                <span className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-[#0F1B33] dark:text-white block mt-0.5">
                  {formatBDT(equity.myTotalEquityBalance)}
                </span>
                <span className="text-[11px] font-mono text-[#4E5E78] dark:text-[#9BB0CD] tabular-nums block mt-0.5 truncate">
                  {equity.myActiveProjectAllocation > 0
                    ? `Liquid ${formatBDT(equity.myLiquidEquityBalance)} · Proj ${formatBDT(equity.myActiveProjectAllocation)}`
                    : `+${formatBDT(equity.myFinePoolDividend)} fine share · -${formatBDT(equity.myExpenseAndFeeShare)} exp`}
                </span>
              </div>

              <div className="pt-3 sm:pt-0 sm:pl-4">
                <span className="text-xs font-medium text-[#4E5E78] dark:text-[#9BB0CD] block">
                  Outstanding Monthly Due
                </span>
                <span
                  className={`text-xl sm:text-2xl font-extrabold font-mono tabular-nums block mt-0.5 ${
                    myFinancialSummary.totalOutstanding > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-[#0F1B33] dark:text-white'
                  }`}
                >
                  {formatBDT(myFinancialSummary.totalOutstanding)}
                </span>
                <span className="text-[11px] font-mono text-[#4E5E78] dark:text-[#9BB0CD] tabular-nums block mt-0.5 truncate">
                  {myFinancialSummary.totalOutstanding > 0
                    ? `${myFinancialSummary.unpaidMonthsCount} cycles pending`
                    : 'All monthly dues cleared'}
                </span>
              </div>
            </div>

            {/* Share-Proportional Fine Pool & Equity Reconciliation */}
            <div className="rounded-xl bg-[#EFF3F9]/85 dark:bg-[#17243C]/85 border border-[#DFE6F0] dark:border-[#233452] px-3.5 py-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
              <div>
                <span className="text-[10px] font-sans font-semibold text-[#4E5E78] dark:text-[#9BB0CD] block">
                  Fine Pool Dividend ({myShares}/{totalActiveSharesSafe} sh)
                </span>
                <span className="font-bold text-[#92600A] dark:text-[#F0C56E]">
                  +{formatBDT(equity.myFinePoolDividend)}
                </span>
                <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                  Club pool {formatBDT(totalClubFineCollected)} ÷ {totalActiveSharesSafe} sh
                </span>
              </div>
              <div>
                <span className="text-[10px] font-sans font-semibold text-[#4E5E78] dark:text-[#9BB0CD] block">
                  Interest &amp; Project P&amp;L Share
                </span>
                <span
                  className={`font-bold ${
                    equity.myInterestDividend + equity.myProjectPLShare >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {equity.myInterestDividend + equity.myProjectPLShare >= 0 ? '+' : '-'}
                  {formatBDT(Math.abs(equity.myInterestDividend + equity.myProjectPLShare))}
                </span>
                <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                  Int +{formatBDT(equity.myInterestDividend)} · P&amp;L{' '}
                  {equity.myProjectPLShare >= 0 ? '+' : '-'}
                  {formatBDT(Math.abs(equity.myProjectPLShare))}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-sans font-semibold text-[#4E5E78] dark:text-[#9BB0CD] block">
                  Club Expense &amp; Bank Fee Share
                </span>
                <span className="font-bold text-rose-600 dark:text-rose-400">
                  -{formatBDT(equity.myExpenseAndFeeShare)}
                </span>
                <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                  {Math.round(equity.shareRatio * 1000) / 10}% of {formatBDT(totalClubExpenses + totalBankCharges)}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-sans font-semibold text-[#4E5E78] dark:text-[#9BB0CD] block">
                  Active Project Allocation
                </span>
                <span className="font-bold text-[#0369A1] dark:text-[#38BDF8]">
                  {formatBDT(equity.myActiveProjectAllocation)}
                </span>
                <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                  Liquid cash share: {formatBDT(equity.myLiquidEquityBalance)}
                </span>
              </div>
            </div>

            {/* Clean Progress Track */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                <span className="font-semibold text-[#0F1B33] dark:text-slate-200">
                  Settlement Progress · {paidProgress}%
                </span>
                <span className="text-[#4E5E78] dark:text-[#9BB0CD]">
                  {myFinancialSummary.totalPaidMonths} settled · {myFinancialSummary.unpaidMonthsCount} pending · Billed{' '}
                  {formatBDT(myFinancialSummary.totalBilled)}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#EFF3F9] dark:bg-[#17243C] overflow-hidden">
                <div
                  style={{ width: `${paidProgress}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#38BDF8] transition-all duration-500"
                />
              </div>
            </div>
          </div>

          {/* Marketplace Tabbed Workspace */}
          <div
            id="marketplace-account-tabs"
            className="surface-card rounded-2xl overflow-hidden"
          >
            {/* Clean Underline Tab Navigation */}
            <div className="px-4 sm:px-5 border-b border-[#DFE6F0] dark:border-[#233452] flex items-center gap-1 max-w-full overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab('billing')}
                className={`px-3.5 py-3.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'billing'
                    ? 'border-[#1D4ED8] text-[#1D4ED8] dark:border-[#60A5FA] dark:text-[#60A5FA]'
                    : 'border-transparent text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B33] dark:hover:text-white'
                }`}
              >
                Recent Billing
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('insights')}
                className={`px-3.5 py-3.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'insights'
                    ? 'border-[#1D4ED8] text-[#1D4ED8] dark:border-[#60A5FA] dark:text-[#60A5FA]'
                    : 'border-transparent text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B33] dark:hover:text-white'
                }`}
              >
                Analytics &amp; Notices ({announcements.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className={`px-3.5 py-3.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'profile'
                    ? 'border-[#1D4ED8] text-[#1D4ED8] dark:border-[#60A5FA] dark:text-[#60A5FA]'
                    : 'border-transparent text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B33] dark:hover:text-white'
                }`}
              >
                Profile Settings
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('security')}
                className={`px-3.5 py-3.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'security'
                    ? 'border-[#1D4ED8] text-[#1D4ED8] dark:border-[#60A5FA] dark:text-[#60A5FA]'
                    : 'border-transparent text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B33] dark:hover:text-white'
                }`}
              >
                Password &amp; Message Admin
              </button>
            </div>

            {/* Tab 1: Recent Billing Cycles (Clean 6-Column Marketplace Orders Table) */}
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
                        <th className="py-3 px-5 font-semibold text-right whitespace-nowrap">Receipt &amp; Proof</th>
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
                                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[#92600A] dark:text-[#F0C56E] hover:bg-[#D6AC62]/15 rounded-lg cursor-pointer"
                                        title="View Bank / Transfer Proof Image"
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
                                          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 dark:hover:bg-[#60A5FA]/15 rounded-lg cursor-pointer"
                                          title="Download Receipt Image (PNG)"
                                        >
                                          <ImageDown className="w-4 h-4" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setReceiptDue(d)}
                                          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[#0369A1] dark:text-[#38BDF8] hover:bg-[#0369A1]/10 dark:hover:bg-[#38BDF8]/15 rounded-lg cursor-pointer"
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

            {/* Tab 2: Analytics Chart & Club Announcements */}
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
                            <span className="font-bold text-[#92600A] dark:text-[#F0C56E]">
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

            {/* Tab 3: Edit Profile & Privacy */}
            {activeTab === 'profile' && (
              <form onSubmit={handleUpdatePersonalProfile} className="p-4 sm:p-6 space-y-4 text-xs">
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
            )}

            {/* Tab 4: Security & Direct Message Admin */}
            {activeTab === 'security' && (
              <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs divide-y md:divide-y-0 md:divide-x divide-[#DFE6F0] dark:divide-[#233452]">
                {/* Password Section */}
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

                {/* Treasurer Messaging Section */}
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
