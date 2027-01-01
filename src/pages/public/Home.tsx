import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useClubData } from '../../hooks/useClubData';
import { useAuth } from '../../hooks/useAuth';
import { ClubProject } from '../../types';
import { formatBDT, formatDate } from '../../utils/formatters';
import { resolveRenderableProofImageUrl } from '../../utils/proofImageUtils';
import {
  getProjectNetProfitLoss,
  PROJECT_CATEGORY_META,
  PROJECT_STATUS_META,
} from '../../utils/projectAccounting';
import { PageTransition, RevealSection } from '../../components/ui/MotionPrimitives';
import {
  AnimatedNumber,
  ChartFrame,
  MemberAvatar,
  SpotCard,
} from '../../components/admin/analytics/AnalyticsPrimitives';
import { BirthdayCelebrationCard } from '../../components/BirthdayCelebrationCard';
import { ProjectDetailModal } from '../../components/ProjectDetailModal';
import crestImage from '../../assets/images/bondhon_club_crest_1793703027252.jpg';
import {
  Users,
  ShieldCheck,
  ArrowRight,
  AlertTriangle,
  MapPin,
  TrendingUp,
  Coins,
  Crown,
  ChevronRight,
  Lock,
  Landmark,
  Smartphone,
  Trophy,
  Copy,
  Check,
  Info,
  Briefcase,
  Eye,
  BookOpen,
  RefreshCw,
} from 'lucide-react';

const GRID_STROKE = 'rgba(154, 164, 178, 0.14)';
const AXIS_COLOR = '#9AA4B2';
const COLOR_BLUE = '#5B8DEF';
const COLOR_TEAL = '#3DD6C6';
const COLOR_VIOLET = '#9B8CFF';
const COLOR_BRASS = '#D6AC62';
const COLOR_SUCCESS = '#3FB984';
const COLOR_WARNING = '#E5A84B';
const COLOR_DANGER = '#F06A6A';

const AnimatedCrestMedallion: React.FC<{ size?: 'md' | 'lg' }> = ({ size = 'lg' }) => {
  const prefersReduced = useReducedMotion();
  const outerSize =
    size === 'md' ? 'w-44 h-44 sm:w-52 sm:h-52' : 'w-56 h-56 sm:w-72 sm:h-72';

  return (
    <div className={`relative ${outerSize} flex items-center justify-center shrink-0`}>
      {/* Soft brass outer aura ring */}
      <div
        aria-hidden="true"
        className="adm-pulse-breathe absolute inset-0 rounded-full pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(214,172,98,0.18) 0%, rgba(214,172,98,0.05) 56%, transparent 74%)',
        }}
      />

      {/* Delicate rotating brass arc */}
      <motion.svg
        aria-hidden="true"
        viewBox="0 0 240 240"
        className="absolute inset-0 w-full h-full pointer-events-none"
        animate={prefersReduced ? undefined : { rotate: 360 }}
        transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
      >
        <circle
          cx="120"
          cy="120"
          r="112"
          fill="none"
          stroke="rgba(214, 172, 98, 0.24)"
          strokeWidth="1.25"
          strokeDasharray="6 10"
        />
        <circle
          cx="120"
          cy="120"
          r="102"
          fill="none"
          stroke="rgba(214, 172, 98, 0.5)"
          strokeWidth="1.5"
          strokeDasharray="86 560"
          strokeLinecap="round"
        />
      </motion.svg>

      {/* Inner medallion */}
      <div className="relative w-[82%] h-[82%] rounded-full p-2 bg-[#171A21] border border-[#D6AC62]/55 ring-4 ring-[#D6AC62]/15">
        <div className="w-full h-full rounded-full overflow-hidden bg-[#0E1014]">
          <img
            src={crestImage}
            alt="Bondhon 2017 Official Emblem"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover rounded-full"
          />
        </div>
      </div>
    </div>
  );
};

export const Home: React.FC = () => {
  const {
    publicMembers,
    publicClubHighlights,
    clubProjects,
    isLiveSupabaseSynced,
    refreshData,
  } = useClubData();
  const { isAuthenticated, isLoading: authLoading, canAccessAdmin, isAdmin } = useAuth();
  const prefersReduced = useReducedMotion();

  const [copiedField, setCopiedField] = useState<'mobile' | 'bank' | null>(null);
  const [selectedProject, setSelectedProject] = useState<ClubProject | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [refreshingPublic, setRefreshingPublic] = useState(false);
  const [hiddenMix, setHiddenMix] = useState<Record<string, boolean>>({});

  // Periodically refresh public figures via existing public queries only when live-synced & visible
  useEffect(() => {
    if (!isAuthenticated || !isLiveSupabaseSynced) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshData();
      }
    }, 60000);
    return () => window.clearInterval(interval);
  }, [isAuthenticated, isLiveSupabaseSynced, refreshData]);

  const handleManualRefresh = async () => {
    setRefreshingPublic(true);
    try {
      await refreshData();
    } finally {
      window.setTimeout(() => setRefreshingPublic(false), 350);
    }
  };

  const handleCopyText = async (text: string, field: 'mobile' | 'bank') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 2000);
    } catch {
      // ignore clipboard denial in restricted iframe
    }
  };

  // Executive Committee members
  const executiveMembers = useMemo(() => {
    return publicMembers.filter(
      (m) => m.designation && !m.designation.toLowerCase().startsWith('member')
    );
  }, [publicMembers]);

  const totalMembers = publicMembers.length || 21;
  const activeProjCapital = publicClubHighlights.activeProjectsCapital || 0;
  const realizedProjPL = publicClubHighlights.realizedProjectNetPL || 0;
  const totalOutflows =
    (publicClubHighlights.totalBankCharges || 0) +
    (publicClubHighlights.totalClubExpenses || 0);
  const totalAdmission = publicClubHighlights.totalAdmissionFees || 0;
  const totalInflows =
    (publicClubHighlights.totalPrincipalCollected || 0) +
    (publicClubHighlights.totalFineCollected || 0) +
    totalAdmission +
    (publicClubHighlights.totalBankInterest || 0) +
    Math.max(0, realizedProjPL);

  const retainedPct =
    totalInflows > 0
      ? Math.max(0, Math.min(100, Math.round((publicClubHighlights.netClubAvailableBalance / totalInflows) * 100)))
      : 0;

  const ringRadius = 64;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - retainedPct / 100);

  const fundMixData = useMemo(
    () =>
      [
        {
          key: 'principal',
          name: 'মূল কিস্তি',
          value: publicClubHighlights.totalPrincipalCollected || 0,
          color: COLOR_BLUE,
        },
        {
          key: 'fine',
          name: 'জরিমানা আদায়',
          value: publicClubHighlights.totalFineCollected || 0,
          color: COLOR_BRASS,
        },
        {
          key: 'admission',
          name: 'ভর্তি ফি',
          value: totalAdmission,
          color: COLOR_VIOLET,
        },
        {
          key: 'interest',
          name: 'ব্যাংক মুনাফা',
          value: publicClubHighlights.totalBankInterest || 0,
          color: COLOR_TEAL,
        },
        {
          key: 'projectProfit',
          name: 'প্রজেক্ট লাভ',
          value: Math.max(0, realizedProjPL),
          color: COLOR_SUCCESS,
        },
      ].filter((d) => d.value > 0),
    [publicClubHighlights, totalAdmission, realizedProjPL]
  );

  const visibleMixData = useMemo(
    () => fundMixData.filter((d) => !hiddenMix[d.key]),
    [fundMixData, hiddenMix]
  );

  const visibleMixTotal = useMemo(
    () => visibleMixData.reduce((sum, d) => sum + d.value, 0),
    [visibleMixData]
  );

  const allocationBars = useMemo(
    () =>
      [
        {
          name: 'নিট তহবিল',
          Amount: Math.max(0, publicClubHighlights.netClubAvailableBalance || 0),
          color: COLOR_TEAL,
        },
        {
          name: 'চলমান বিনিয়োগ',
          Amount: activeProjCapital,
          color: COLOR_BRASS,
        },
        {
          name: 'খরচ ও চার্জ',
          Amount: totalOutflows,
          color: COLOR_DANGER,
        },
      ].filter((r) => r.Amount > 0),
    [publicClubHighlights.netClubAvailableBalance, activeProjCapital, totalOutflows]
  );

  const fineSharePct =
    publicClubHighlights.totalCollected > 0
      ? Math.min(
          100,
          Math.round((publicClubHighlights.totalFineCollected / publicClubHighlights.totalCollected) * 100)
        )
      : 0;

  if (authLoading) {
    return (
      <div className="dark admin-live-shell min-h-[calc(100vh-4rem)] bg-[#0E1014] text-[#EDEFF3]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center animate-pulse">
            <div className="lg:col-span-7 space-y-5">
              <div className="h-4 w-64 rounded bg-[#1F232C]" />
              <div className="h-12 w-3/4 rounded-xl bg-[#1F232C]" />
              <div className="h-5 w-full max-w-xl rounded bg-[#1F232C]" />
              <div className="h-11 w-48 rounded-xl bg-[#1F232C]" />
            </div>
            <div className="lg:col-span-5 flex justify-center">
              <div className="w-60 h-60 sm:w-72 sm:h-72 rounded-full bg-[#171A21] border border-[#2A2F3A]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* --------------------------------------------------------------------------
   * UNAUTHENTICATED PORTAL ENTRANCE
   * -------------------------------------------------------------------------- */
  if (!isAuthenticated) {
    return (
      <div className="dark admin-live-shell min-h-[calc(100vh-4rem)] bg-[#0E1014] text-[#EDEFF3] relative overflow-hidden flex items-center">
        {/* Faint aurora glow strictly behind the hero */}
        <div
          aria-hidden="true"
          className="adm-aurora-blob pointer-events-none absolute -top-24 left-1/4 w-96 h-96 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(91,141,239,0.18) 0%, rgba(214,172,98,0.1) 48%, transparent 74%)',
            filter: 'blur(46px)',
          }}
        />
        <div
          aria-hidden="true"
          className="adm-aurora-blob pointer-events-none absolute bottom-0 right-10 w-80 h-72 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(61,214,198,0.12) 0%, rgba(155,140,255,0.09) 52%, transparent 76%)',
            filter: 'blur(42px)',
            animationDelay: '-6s',
          }}
        />

        <PageTransition className="relative z-10 w-full py-12 sm:py-20">
          <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-6 text-left">
                <div className="text-xs font-medium text-[#9AA4B2] flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="text-[#D6AC62] font-semibold">Bondhon 2017</span>
                  <span aria-hidden="true">·</span>
                  <span>Private Cooperative Portal</span>
                </div>

                <div className="space-y-3">
                  <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-[#EDEFF3] leading-[1.08] text-balance">
                    সদস্য পোর্টালে স্বাগতম
                  </h1>
                  <p className="text-xl sm:text-2xl font-bold text-[#5B8DEF] text-balance">
                    বন্ধুত্ব সমবায় সমিতি · এস.এস.সি ব্যাচ ২০১৭
                  </p>
                </div>

                <p className="text-base sm:text-lg text-[#9AA4B2] leading-relaxed max-w-xl">
                  এটি নিবন্ধিত সদস্যদের জন্য নির্ধারিত সুরক্ষিত ডিজিটাল ওয়ার্কস্পেস। সম্পূর্ণ তহবিল, প্রজেক্ট এবং ব্যক্তিগত হিসাব দেখতে অনুগ্রহ করে সাইন ইন করুন।
                </p>

                <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-7 py-3 text-sm font-bold rounded-xl bg-[#5B8DEF] hover:bg-[#4B7DE0] text-[#0E1014] transition-colors group whitespace-nowrap shrink-0"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Member Login</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </Link>

                  <Link
                    to="/constitution"
                    className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 text-sm font-semibold rounded-xl bg-[#171A21] border border-[#2A2F3A] hover:bg-[#1F232C] text-[#EDEFF3] transition-colors whitespace-nowrap shrink-0"
                  >
                    <BookOpen className="w-4 h-4 text-[#D6AC62]" />
                    <span>গঠনতন্ত্র পড়ুন</span>
                  </Link>
                </div>

                <div className="pt-6 border-t border-[#2A2F3A] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#9AA4B2]">
                  <span>বন্ধুত্ব সমবায় সমিতি</span>
                  <span aria-hidden="true">·</span>
                  <span>এস.এস.সি ব্যাচ ২০১৭</span>
                  <span aria-hidden="true">·</span>
                  <span>শুধুমাত্র অনুমোদিত সদস্য</span>
                </div>
              </div>

              <div className="lg:col-span-5">
                <SpotCard className="p-8 sm:p-10 flex flex-col items-center text-center">
                  <AnimatedCrestMedallion size="md" />
                  <div className="mt-6 space-y-1">
                    <h2 className="text-xl font-extrabold tracking-tight text-[#EDEFF3]">
                      Bondhon 2017
                    </h2>
                    <p className="text-xs text-[#D6AC62]">
                      Member Access Workspace · Est. 2024
                    </p>
                  </div>
                </SpotCard>
              </div>
            </div>
          </section>
        </PageTransition>
      </div>
    );
  }

  /* --------------------------------------------------------------------------
   * AUTHENTICATED FULL LANDING PAGE
   * -------------------------------------------------------------------------- */
  return (
    <div className="dark admin-live-shell min-h-[calc(100vh-4rem)] bg-[#0E1014] text-[#EDEFF3]">
      <PageTransition className="space-y-16 sm:space-y-24 pb-20">
        {/* 1. HERO SECTION */}
        <section className="relative overflow-hidden border-b border-[#2A2F3A] bg-[#0E1014] pt-10 sm:pt-16 pb-12 sm:pb-20">
          {/* Faint aurora glow strictly behind the hero only */}
          <div
            aria-hidden="true"
            className="adm-aurora-blob pointer-events-none absolute -top-28 -left-20 w-[26rem] h-[26rem] rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(91,141,239,0.2) 0%, rgba(61,214,198,0.09) 48%, transparent 74%)',
              filter: 'blur(46px)',
            }}
          />
          <div
            aria-hidden="true"
            className="adm-aurora-blob pointer-events-none absolute -bottom-24 right-8 w-[24rem] h-[20rem] rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(214,172,98,0.16) 0%, rgba(155,140,255,0.08) 52%, transparent 76%)',
              filter: 'blur(44px)',
              animationDelay: '-5s',
            }}
          />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
              {/* Left Copy & Metrics */}
              <div className="lg:col-span-7 space-y-6 text-left">
                <div className="text-xs font-medium text-[#9AA4B2] flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="text-[#D6AC62] font-semibold">বন্ধুত্ব সমবায় সমিতি</span>
                  <span aria-hidden="true">·</span>
                  <span>এস.এস.সি ব্যাচ ২০১৭</span>
                  <span aria-hidden="true">·</span>
                  <span>স্থাপিত: ০১/০৪/২০২৪ ইং</span>
                </div>

                <div className="space-y-2">
                  <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#EDEFF3] leading-[1.08] text-balance">
                    Bondhon 2017
                  </h1>
                  <p className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#5B8DEF] text-balance">
                    বন্ধুত্ব সমবায় সমিতি
                  </p>
                </div>

                <p className="text-base sm:text-lg text-[#9AA4B2] leading-relaxed max-w-2xl">
                  চরচান্দা খাসমহল বাজার ভিত্তিক এস.এস.সি ব্যাচ ২০১৭-এর সমবায় ও সামাজিক উন্নয়ন প্ল্যাটফর্ম। নিয়মিত সঞ্চয়, স্বচ্ছ ডিজিটাল হিসাবরক্ষণ ও পারস্পরিক আস্থার সম্মিলিত উদ্যোগ।
                </p>

                {/* Primary & Secondary CTAs */}
                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
                  <Link
                    to={canAccessAdmin ? '/admin/dashboard' : '/member/profile'}
                    className="min-h-[48px] px-6 py-3 text-sm font-bold rounded-xl bg-[#5B8DEF] hover:bg-[#4B7DE0] text-[#0E1014] transition-colors flex items-center justify-center gap-2 group whitespace-nowrap"
                  >
                    <Lock className="w-4 h-4" />
                    <span>{canAccessAdmin ? 'পোর্টাল ড্যাশবোর্ড' : 'Member Portal'}</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </Link>

                  <Link
                    to="/members"
                    className="min-h-[48px] px-5 py-3 text-sm font-semibold rounded-xl bg-[#171A21] hover:bg-[#1F232C] border border-[#2A2F3A] text-[#EDEFF3] transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Users className="w-4 h-4 text-[#D6AC62]" />
                    <span>সদস্য তালিকা ({totalMembers})</span>
                  </Link>
                </div>

                {/* 4 Count-Up Quantitative Metrics */}
                <div className="pt-6 border-t border-[#2A2F3A] grid grid-cols-2 sm:grid-cols-4 gap-5">
                  <div>
                    <span className="text-2xl sm:text-3xl font-extrabold text-[#EDEFF3] tabular-nums block">
                      <AnimatedNumber value={totalMembers} />
                    </span>
                    <span className="text-xs text-[#9AA4B2] font-medium">সক্রিয় সদস্য</span>
                  </div>

                  <div>
                    <span className="text-2xl sm:text-3xl font-extrabold text-[#3DD6C6] tabular-nums block">
                      ৳<AnimatedNumber value={500} />
                    </span>
                    <span className="text-xs text-[#9AA4B2] font-medium">মাসিক কিস্তি / নাম</span>
                  </div>

                  <div>
                    <span className="text-2xl sm:text-3xl font-extrabold text-[#EDEFF3] tabular-nums block">
                      <AnimatedNumber value={12} /> তারিখ
                    </span>
                    <span className="text-xs text-[#9AA4B2] font-medium">জমার শেষ সময়</span>
                  </div>

                  <div>
                    <span className="text-2xl sm:text-3xl font-extrabold text-[#D6AC62] tabular-nums block">
                      <AnimatedNumber value={100} />%
                    </span>
                    <span className="text-xs text-[#9AA4B2] font-medium">স্বচ্ছ ডিজিটাল অডিট</span>
                  </div>
                </div>
              </div>

              {/* Right Framed Animated Crest Showcase + Office Location */}
              <div className="lg:col-span-5 flex justify-center">
                <div className="relative p-2 sm:p-8 max-w-full flex flex-col items-center">
                  <AnimatedCrestMedallion size="lg" />

                  <div className="mt-5 w-full grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5 sm:contents">
                    {/* Office Location Card */}
                    <SpotCard className="sm:absolute sm:bottom-1 sm:left-0 p-3 flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#D6AC62]/15 text-[#D6AC62] flex items-center justify-center shrink-0">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-[#EDEFF3] block truncate">
                          চরচান্দা খাসমহল বাজার
                        </span>
                        <span className="text-xs text-[#9AA4B2] block truncate">
                          সমিতির স্থায়ী কার্যালয়
                        </span>
                      </div>
                    </SpotCard>

                    {/* Verified Ledger Card */}
                    <SpotCard className="sm:absolute sm:top-2 sm:right-0 p-3 flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#5B8DEF]/15 text-[#5B8DEF] flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-[#EDEFF3] block truncate">
                          স্বচ্ছ আর্থিক হিসাব
                        </span>
                        <span className="text-xs text-[#9AA4B2] block truncate">
                          যাচাইকৃত ডিজিটাল লেজার
                        </span>
                      </div>
                    </SpotCard>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 1B. CELEBRATION BANNER (Only visible 2 days before through birthday date in BST) */}
        <BirthdayCelebrationCard />

        {/* 2. FINANCIAL HIGHLIGHTS & CHARTS (Public Aggregate Data Only) */}
        <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-[#9AA4B2] mb-1">
                <span className="text-[#D6AC62] font-semibold">স্বচ্ছ তহবিল বিবরণী</span>
                {isLiveSupabaseSynced && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={handleManualRefresh}
                      className="inline-flex items-center gap-1.5 text-[#3FB984] font-semibold cursor-pointer hover:underline"
                      title="Refresh public figures"
                    >
                      <span className="relative flex h-2 w-2">
                        <span className="adm-dot-ping absolute inline-flex h-full w-full rounded-full bg-[#3FB984]" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-[#3FB984]" />
                      </span>
                      <span>Live</span>
                      <RefreshCw
                        className={`w-3 h-3 ${refreshingPublic ? 'animate-spin' : ''}`}
                      />
                    </button>
                  </>
                )}
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#EDEFF3] tracking-tight">
                সমিতির মোট সংগ্রহ ও জরিমানা হিসাব
              </h2>
            </div>

            <Link
              to={canAccessAdmin ? '/admin/fines' : '/member/payment-history'}
              className="min-h-[44px] sm:min-h-0 text-xs sm:text-sm font-semibold text-[#5B8DEF] hover:underline inline-flex items-center gap-1 self-start sm:self-auto"
            >
              <span>বিস্তারিত লেজার দেখুন</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Row 1: Fund Pulse Ring + Public Fund Composition Donut */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <SpotCard className="xl:col-span-7 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-6">
              {/* Animated Fund Retention Ring */}
              <div className="relative w-44 h-44 mx-auto sm:mx-0 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
                  <defs>
                    <linearGradient id="home-fund-ring" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor={COLOR_BLUE} />
                      <stop offset="55%" stopColor={COLOR_TEAL} />
                      <stop offset="100%" stopColor={COLOR_BRASS} />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="80"
                    cy="80"
                    r={ringRadius}
                    fill="none"
                    stroke="#2A2F3A"
                    strokeWidth="12"
                  />
                  <motion.circle
                    cx="80"
                    cy="80"
                    r={ringRadius}
                    fill="none"
                    stroke="url(#home-fund-ring)"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    initial={prefersReduced ? { strokeDashoffset: ringOffset } : { strokeDashoffset: ringCircumference }}
                    whileInView={{ strokeDashoffset: ringOffset }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                  <span className="text-xs font-medium text-[#9AA4B2]">
                    নিট তহবিল
                  </span>
                  <span className="text-lg font-extrabold text-[#EDEFF3] tabular-nums mt-0.5 leading-tight">
                    <AnimatedNumber
                      value={publicClubHighlights.netClubAvailableBalance}
                      formatter={(v) => formatBDT(Math.round(v))}
                    />
                  </span>
                  <span className="text-xs font-semibold text-[#3DD6C6] tabular-nums mt-0.5">
                    {retainedPct}% অবশিষ্ট
                  </span>
                </div>
              </div>

              {/* Fund Summary Breakdown */}
              <div className="flex-1 min-w-0 space-y-4">
                <div>
                  <span className="text-xs text-[#9AA4B2] block">
                    নিট বর্তমান তহবিল (Available Balance)
                  </span>
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#EDEFF3] tabular-nums mt-1">
                    <AnimatedNumber
                      value={publicClubHighlights.netClubAvailableBalance}
                      formatter={(v) => formatBDT(Math.round(v))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-3 pt-3 border-t border-[#2A2F3A] text-xs tabular-nums">
                  <div>
                    <span className="text-[#9AA4B2] block">মোট সংগ্রহ</span>
                    <span className="font-bold text-[#5B8DEF] text-sm">
                      {formatBDT(publicClubHighlights.totalCollected)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#9AA4B2] block">মূল কিস্তি</span>
                    <span className="font-bold text-[#EDEFF3] text-sm">
                      {formatBDT(publicClubHighlights.totalPrincipalCollected)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#9AA4B2] block">ব্যাংক মুনাফা</span>
                    <span className="font-bold text-[#3DD6C6] text-sm">
                      {formatBDT(publicClubHighlights.totalBankInterest)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#9AA4B2] block">খরচ ও চার্জ</span>
                    <span className="font-bold text-[#F06A6A] text-sm">
                      {formatBDT(totalOutflows)}
                    </span>
                  </div>
                  {activeProjCapital > 0 && (
                    <div>
                      <span className="text-[#9AA4B2] block">প্রজেক্ট বিনিয়োগ</span>
                      <span className="font-bold text-[#D6AC62] text-sm">
                        {formatBDT(activeProjCapital)}
                      </span>
                    </div>
                  )}
                  {realizedProjPL !== 0 && (
                    <div>
                      <span className="text-[#9AA4B2] block">
                        {realizedProjPL >= 0 ? 'প্রজেক্ট নিট লাভ' : 'প্রজেক্ট নিট ক্ষতি'}
                      </span>
                      <span
                        className={`font-bold text-sm ${
                          realizedProjPL >= 0 ? 'text-[#3FB984]' : 'text-[#F06A6A]'
                        }`}
                      >
                        {realizedProjPL >= 0 ? '+' : '-'}
                        {formatBDT(Math.abs(realizedProjPL))}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </SpotCard>

            <div className="xl:col-span-5 min-w-0">
              <ChartFrame
                title="তহবিল আয়ের উৎস"
                subtitle="পাবলিক পরিসংখ্যান অনুযায়ী মোট আয়ের বিভাজন"
                legend={fundMixData.map((d) => ({
                  key: d.key,
                  label: d.name,
                  color: d.color,
                }))}
                hiddenSeries={hiddenMix}
                onToggleSeries={(key) =>
                  setHiddenMix((prev) => ({ ...prev, [key]: !prev[key] }))
                }
                empty={visibleMixData.length === 0}
              >
                {(isFs) => (
                  <div className={`relative w-full ${isFs ? 'h-[360px]' : 'h-[210px]'}`}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={visibleMixData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={isFs ? 88 : 60}
                          outerRadius={isFs ? 128 : 86}
                          paddingAngle={3}
                          stroke="none"
                          animationDuration={750}
                        >
                          {visibleMixData.map((entry) => (
                            <Cell key={entry.key} fill={entry.color} />
                          ))}
                        </Pie>
                        <RechartsTooltip
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null;
                            const item = payload[0].payload as {
                              name: string;
                              value: number;
                              color: string;
                            };
                            const pct =
                              visibleMixTotal > 0
                                ? Math.round((item.value / visibleMixTotal) * 100)
                                : 0;
                            return (
                              <div className="rounded-xl bg-[#121419] border border-[#2A2F3A] px-3 py-2 text-xs text-[#EDEFF3] tabular-nums">
                                <div className="flex items-center gap-2 font-semibold">
                                  <span
                                    className="w-2.5 h-2.5 rounded-[3px]"
                                    style={{ backgroundColor: item.color }}
                                  />
                                  <span>{item.name}</span>
                                </div>
                                <div className="text-[#9AA4B2] mt-0.5">
                                  {formatBDT(item.value)} ({pct}%)
                                </div>
                              </div>
                            );
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-xs text-[#9AA4B2]">মোট আয়</span>
                      <span className="text-base font-bold text-[#EDEFF3] tabular-nums mt-0.5">
                        {formatBDT(visibleMixTotal)}
                      </span>
                    </div>
                  </div>
                )}
              </ChartFrame>
            </div>
          </div>

          {/* Row 2: Fine Collections, Top Fine Contributor & Allocation Bar Chart */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Fine Collections */}
            <SpotCard className="md:col-span-4 p-6 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#9AA4B2]">
                  মোট জরিমানা আদায়
                </span>
                <div className="w-9 h-9 rounded-xl bg-[#D6AC62]/15 text-[#D6AC62] flex items-center justify-center shrink-0">
                  <Coins className="w-4 h-4" />
                </div>
              </div>

              <div className="space-y-3">
                <div className="text-3xl font-extrabold text-[#D6AC62] tabular-nums">
                  <AnimatedNumber
                    value={publicClubHighlights.totalFineCollected}
                    formatter={(v) => formatBDT(Math.round(v))}
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#9AA4B2] tabular-nums">
                    <span>মোট সংগ্রহের অনুপাত</span>
                    <span className="font-semibold text-[#EDEFF3]">{fineSharePct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#121419] border border-[#2A2F3A] overflow-hidden">
                    <motion.div
                      initial={prefersReduced ? { width: `${fineSharePct}%` } : { width: 0 }}
                      whileInView={{ width: `${fineSharePct}%` }}
                      viewport={{ once: true, amount: 0.3 }}
                      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                      className="h-full rounded-full bg-[#D6AC62]"
                    />
                  </div>
                </div>
                <p className="text-xs text-[#9AA4B2] leading-relaxed">
                  ১২ তারিখের পর বিলম্ব পরিশোধের জরিমানা (৳৫০/নাম) থেকে সংগৃহীত
                </p>
              </div>
            </SpotCard>

            {/* Top Fine Contributor */}
            <SpotCard className="md:col-span-4 p-6 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#9AA4B2]">
                  সর্বোচ্চ জরিমানা প্রদানকারী
                </span>
                <div className="w-9 h-9 rounded-xl bg-[#D6AC62]/15 text-[#D6AC62] flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4" />
                </div>
              </div>

              {publicClubHighlights.topFineContributors.length > 0 ? (
                <div className="space-y-3">
                  {(() => {
                    const top = publicClubHighlights.topFineContributors[0];
                    return (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <MemberAvatar
                            name={top.full_name}
                            memberCode={top.member_code}
                            src={top.profile_image_url}
                            size="md"
                            className="ring-2 ring-[#D6AC62]/50"
                          />
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-[#EDEFF3] truncate">
                              {top.full_name}
                            </h3>
                            <span className="text-xs text-[#9AA4B2] block tabular-nums">
                              {top.member_code} · {top.fined_months} মাস
                            </span>
                          </div>
                        </div>
                        <span className="font-extrabold text-lg text-[#D6AC62] tabular-nums shrink-0">
                          {formatBDT(top.total_fine_paid)}
                        </span>
                      </div>
                    );
                  })()}

                  {publicClubHighlights.topFineContributors.length > 1 && (
                    <div className="pt-2.5 border-t border-[#2A2F3A] space-y-1.5 text-xs text-[#9AA4B2]">
                      {publicClubHighlights.topFineContributors.slice(1, 3).map((runner, idx) => (
                        <div
                          key={runner.member_id}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="truncate">
                            {idx + 2}. {runner.full_name} ({runner.member_code})
                          </span>
                          <span className="font-semibold text-[#EDEFF3] tabular-nums shrink-0">
                            {formatBDT(runner.total_fine_paid)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <div className="text-base font-bold text-[#EDEFF3]">
                    এখনো কোনো জরিমানা রেকর্ড নেই
                  </div>
                  <p className="text-xs text-[#9AA4B2] mt-1">
                    সকল সদস্য সময়মতো মাসিক সঞ্চয় কিস্তি পরিশোধ করেছেন।
                  </p>
                </div>
              )}
            </SpotCard>

            {/* Fund Allocation Mini Chart */}
            <div className="md:col-span-4 min-w-0">
              <ChartFrame
                title="তহবিল বণ্টন"
                subtitle="নিট তহবিল, বিনিয়োগ ও খরচের তুলনা"
                empty={allocationBars.length === 0}
              >
                {(isFs) => (
                  <div className={`w-full ${isFs ? 'h-[340px]' : 'h-[168px]'}`}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={allocationBars} margin={{ top: 8, right: 8, left: -12, bottom: 2 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 11, fill: AXIS_COLOR }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: AXIS_COLOR }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `৳${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                        />
                        <RechartsTooltip
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null;
                            const row = payload[0].payload as { name: string; Amount: number; color: string };
                            return (
                              <div className="rounded-xl bg-[#121419] border border-[#2A2F3A] px-3 py-2 text-xs text-[#EDEFF3] tabular-nums">
                                <span className="font-semibold">{row.name}</span>
                                <div className="text-[#9AA4B2] mt-0.5">{formatBDT(row.Amount)}</div>
                              </div>
                            );
                          }}
                          cursor={{ fill: 'rgba(154,164,178,0.06)' }}
                        />
                        <Bar dataKey="Amount" radius={[6, 6, 0, 0]} maxBarSize={42} animationDuration={750}>
                          {allocationBars.map((row) => (
                            <Cell key={row.name} fill={row.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </ChartFrame>
            </div>
          </div>
        </RevealSection>

        {/* 3. EXECUTIVE COMMITTEE BOARD */}
        <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D6AC62] mb-1">
                <Crown className="w-4 h-4" />
                <span>ব্যবস্থাপনা কমিটি · ধারা ৩.১</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#EDEFF3] tracking-tight">
                কার্যনির্বাহী পরিষদ
              </h2>
              <p className="text-sm text-[#9AA4B2] mt-1">
                বন্ধুত্ব সমবায় সমিতির নীতি নির্ধারণ ও আর্থিক পরিচালনা পরিষদ
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {executiveMembers.map((officer) => (
              <Link
                key={officer.id}
                to={`/members/${encodeURIComponent(officer.member_code)}`}
                className="group block"
              >
                <SpotCard className="p-5 flex items-center gap-4 h-full">
                  <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full overflow-hidden ring-2 ring-[#D6AC62]/80 bg-[#1F232C] shrink-0">
                    {officer.profile_image_url && !failedImages[officer.id] ? (
                      <img
                        src={officer.profile_image_url}
                        alt={officer.full_name}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [officer.id]: true }))
                        }
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-bold text-[#EDEFF3]">
                        {officer.full_name.substring(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-xs font-medium text-[#D6AC62] truncate">
                      {officer.member_code} · {officer.designation}
                    </div>
                    <h3 className="font-bold text-[#EDEFF3] text-base truncate group-hover:text-[#5B8DEF] transition-colors">
                      {officer.full_name}
                    </h3>
                    <p className="text-xs text-[#9AA4B2]">
                      কার্যনির্বাহী পরিষদ · প্রোফাইল দেখুন
                    </p>
                  </div>
                </SpotCard>
              </Link>
            ))}
          </div>
        </RevealSection>

        {/* 4. OUR PROJECTS — CLUB JOINT INVESTMENTS & ASSETS */}
        <RevealSection id="our-projects" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B8DEF] mb-1">
                <Briefcase className="w-4 h-4" />
                <span>আমাদের প্রজেক্ট ও বিনিয়োগ</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#EDEFF3] tracking-tight">
                আমাদের যৌথ প্রজেক্টসমূহ ({clubProjects.length})
              </h2>
              <p className="text-sm text-[#9AA4B2] mt-1">
                ক্লাবের তহবিল থেকে ক্রয়কৃত সম্পদ ও ব্যবসাভিত্তিক যৌথ বিনিয়োগের স্বচ্ছ হিসাব — বিস্তারিত দেখতে প্রজেক্টে ক্লিক করুন
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
              <Link
                to="/member/projects"
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#171A21] border border-[#2A2F3A] hover:bg-[#1F232C] text-xs font-bold text-[#EDEFF3] transition-colors whitespace-nowrap"
              >
                <TrendingUp className="w-4 h-4 text-[#5B8DEF]" />
                <span>লাভ ও খরচ পোর্টাল (P&amp;L)</span>
                <ChevronRight className="w-4 h-4" />
              </Link>

              {isAdmin && (
                <Link
                  to="/admin/projects"
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5B8DEF] hover:bg-[#4B7DE0] text-[#0E1014] text-xs font-bold transition-colors whitespace-nowrap"
                >
                  <span>প্রজেক্ট পরিচালনা করুন</span>
                </Link>
              )}
            </div>
          </div>

          {clubProjects.length > 0 && (
            <SpotCard className="px-5 py-4 grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
              <div>
                <span className="text-xs text-[#9AA4B2] block">মোট বিনিয়োগ</span>
                <span className="text-base sm:text-lg font-extrabold text-[#EDEFF3]">
                  <AnimatedNumber
                    value={publicClubHighlights.totalProjectInvested || 0}
                    formatter={(v) => formatBDT(Math.round(v))}
                  />
                </span>
              </div>
              <div>
                <span className="text-xs text-[#9AA4B2] block">চলমান বিনিয়োগ</span>
                <span className="text-base sm:text-lg font-extrabold text-[#D6AC62]">
                  <AnimatedNumber
                    value={publicClubHighlights.activeProjectsCapital || 0}
                    formatter={(v) => formatBDT(Math.round(v))}
                  />
                </span>
              </div>
              <div>
                <span className="text-xs text-[#9AA4B2] block">মোট বিক্রয় / আয়</span>
                <span className="text-base sm:text-lg font-extrabold text-[#3DD6C6]">
                  <AnimatedNumber
                    value={publicClubHighlights.totalProjectRevenue || 0}
                    formatter={(v) => formatBDT(Math.round(v))}
                  />
                </span>
              </div>
              <div>
                <span className="text-xs text-[#9AA4B2] block">নিট লাভ / ক্ষতি</span>
                <span
                  className={`text-base sm:text-lg font-extrabold ${
                    realizedProjPL >= 0 ? 'text-[#3FB984]' : 'text-[#F06A6A]'
                  }`}
                >
                  {realizedProjPL >= 0 ? '+' : '-'}
                  {formatBDT(Math.abs(realizedProjPL))}
                </span>
              </div>
            </SpotCard>
          )}

          {clubProjects.length === 0 ? (
            <SpotCard className="p-8 sm:p-10 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#5B8DEF]/15 text-[#5B8DEF] flex items-center justify-center">
                <Briefcase className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-bold text-[#EDEFF3]">
                যৌথ বিনিয়োগ প্রজেক্ট শীঘ্রই যুক্ত হচ্ছে
              </h3>
              <p className="text-xs sm:text-sm text-[#9AA4B2] max-w-lg mx-auto leading-relaxed">
                বন্ধুত্ব সমবায় সমিতির তহবিল থেকে গরু পালন, কৃষি বা ব্যবসাভিত্তিক কোনো প্রজেক্ট শুরু হলে এখানে তার ছবি, ক্রয়ের তারিখ, মূল্য এবং লাভ-ক্ষতির সম্পূর্ণ হিসাব প্রকাশিত হবে।
              </p>
              {isAdmin && (
                <Link
                  to="/admin/projects"
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#5B8DEF] hover:bg-[#4B7DE0] text-[#0E1014] text-xs font-bold transition-colors"
                >
                  <span>অ্যাডমিন প্যানেল থেকে প্রথম প্রজেক্ট যোগ করুন</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}
            </SpotCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {clubProjects.map((project) => {
                const m = getProjectNetProfitLoss(project);
                const catMeta = PROJECT_CATEGORY_META[project.category] || PROJECT_CATEGORY_META.other;
                const stMeta = PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.active;
                const rawImg = project.image_url?.trim() || '';
                const renderImg = rawImg.startsWith('data:image/')
                  ? rawImg
                  : resolveRenderableProofImageUrl(rawImg);

                const progressPct = m.isSettled
                  ? m.totalCost > 0
                    ? Math.min(100, Math.round((m.saleAmount / m.totalCost) * 100))
                    : 100
                  : m.totalCost > 0
                  ? Math.min(
                      100,
                      Math.round((Math.max(0, m.totalCost - m.extraExpenses) / m.totalCost) * 100)
                    )
                  : 0;
                const progressLabel = m.isSettled ? 'পুঁজি উদ্ধার' : 'মূল ক্রয় অনুপাত';
                const progressColor = m.isSettled
                  ? m.netProfitLoss >= 0
                    ? COLOR_SUCCESS
                    : COLOR_DANGER
                  : COLOR_BRASS;

                return (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => setSelectedProject(project)}
                    className="text-left group cursor-pointer block h-full"
                  >
                    <SpotCard className="h-full flex flex-col justify-between">
                      <div>
                        <div className="relative aspect-[16/10] bg-[#121419] overflow-hidden flex items-center justify-center">
                          {renderImg && !failedImages[project.id] ? (
                            <img
                              src={renderImg}
                              alt={project.name}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedImages((prev) => ({ ...prev, [project.id]: true }))
                              }
                              className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                              loading="lazy"
                            />
                          ) : (
                            <div className="flex flex-col items-center gap-2 text-[#9AA4B2]">
                              <Briefcase className="w-8 h-8 text-[#5B8DEF]" />
                              <span className="text-xs font-semibold">{catMeta.bnLabel}</span>
                            </div>
                          )}
                        </div>

                        <div className="p-5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2 text-xs text-[#9AA4B2]">
                            <span className="truncate">
                              {catMeta.bnLabel} · {formatDate(project.purchase_date)}
                            </span>
                            <span className="font-semibold text-[#D6AC62] shrink-0">
                              {stMeta.bnLabel}
                            </span>
                          </div>

                          <h3 className="text-base sm:text-lg font-extrabold text-[#EDEFF3] group-hover:text-[#5B8DEF] transition-colors line-clamp-1">
                            {project.name}
                          </h3>

                          <p className="text-xs sm:text-sm text-[#9AA4B2] line-clamp-2 leading-relaxed min-h-[44px]">
                            {project.description || 'বিস্তারিত বিবরণ ও খরচের হিসাব দেখতে ক্লিক করুন।'}
                          </p>

                          {/* Project Progress Visual */}
                          <div className="pt-1 space-y-1">
                            <div className="flex items-center justify-between text-xs text-[#9AA4B2] tabular-nums">
                              <span>{progressLabel}</span>
                              <span className="font-semibold text-[#EDEFF3]">{progressPct}%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#121419] border border-[#2A2F3A] overflow-hidden">
                              <motion.div
                                initial={prefersReduced ? { width: `${progressPct}%` } : { width: 0 }}
                                whileInView={{ width: `${progressPct}%` }}
                                viewport={{ once: true, amount: 0.25 }}
                                transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                                className="h-full rounded-full"
                                style={{ backgroundColor: progressColor }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="px-5 py-3.5 border-t border-[#2A2F3A] bg-[#121419]/65 flex items-center justify-between gap-3 tabular-nums">
                        <div>
                          <span className="text-xs text-[#9AA4B2] block">ক্রয় ও মোট খরচ</span>
                          <span className="text-sm font-extrabold text-[#EDEFF3]">
                            {formatBDT(m.totalCost)}
                          </span>
                        </div>

                        <div className="text-right">
                          {m.isSettled ? (
                            <>
                              <span className="text-xs text-[#9AA4B2] block">নিট লাভ / ক্ষতি</span>
                              <span
                                className={`text-sm font-extrabold ${
                                  m.netProfitLoss >= 0 ? 'text-[#3FB984]' : 'text-[#F06A6A]'
                                }`}
                              >
                                {m.netProfitLoss >= 0 ? '+' : '-'}
                                {formatBDT(Math.abs(m.netProfitLoss))}
                              </span>
                            </>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#5B8DEF]">
                              <Eye className="w-3.5 h-3.5" />
                              <span>বিস্তারিত দেখুন</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </SpotCard>
                  </button>
                );
              })}
            </div>
          )}
        </RevealSection>

        {/* 5. PUBLIC MEMBER ROSTER PREVIEW */}
        <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B8DEF] mb-1">
                <Users className="w-4 h-4" />
                <span>আজ ও আগামী · এস.এস.সি ব্যাচ ২০১৭</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#EDEFF3] tracking-tight">
                সম্মানিত সদস্যবৃন্দ ({totalMembers})
              </h2>
              <p className="text-sm text-[#9AA4B2] mt-1">
                বন্ধুত্ব সমবায় সমিতি (এস.এস.সি ব্যাচ ২০১৭)-এর সকল {totalMembers} জন সম্মানিত ও সক্রিয় সদস্যের পরিচিতি
              </p>
            </div>

            <Link
              to="/members"
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#171A21] border border-[#2A2F3A] text-[#EDEFF3] text-xs font-bold hover:bg-[#1F232C] transition-colors self-start sm:self-auto whitespace-nowrap"
            >
              <span>সম্পূর্ণ ডিরেক্টরি দেখুন ({totalMembers})</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#5B8DEF]" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {publicMembers.slice(0, 12).map((member) => {
              const isExec =
                member.designation && !member.designation.toLowerCase().startsWith('member');

              return (
                <Link
                  key={member.id}
                  to={`/members/${encodeURIComponent(member.member_code)}`}
                  className="group block"
                >
                  <SpotCard className="p-4 text-center flex flex-col items-center h-full">
                    <div
                      className={`w-16 h-16 rounded-full overflow-hidden mb-3 bg-[#1F232C] ${
                        isExec ? 'ring-2 ring-[#D6AC62]' : 'ring-1 ring-[#5B8DEF]/45'
                      }`}
                    >
                      {member.profile_image_url && !failedImages[member.id] ? (
                        <img
                          src={member.profile_image_url}
                          alt={member.full_name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [member.id]: true }))
                          }
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs font-bold text-[#EDEFF3]">
                          {member.full_name.substring(0, 2).toUpperCase()}
                        </div>
                      )}
                    </div>

                    <span className="font-mono text-xs text-[#9AA4B2]">
                      {member.member_code}
                    </span>

                    <h4 className="font-bold text-[#EDEFF3] text-xs truncate max-w-full mt-0.5 group-hover:text-[#5B8DEF] transition-colors">
                      {member.full_name}
                    </h4>

                    <span
                      className={`text-xs font-medium truncate max-w-full mt-0.5 ${
                        isExec ? 'text-[#D6AC62]' : 'text-[#5B8DEF]'
                      }`}
                    >
                      {isExec ? member.designation?.split('(')[0] : 'সদস্য'}
                    </span>
                  </SpotCard>
                </Link>
              );
            })}
          </div>
        </RevealSection>

        {/* 6. CONSTITUTION FINANCIAL PILLARS */}
        <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SpotCard className="p-6 sm:p-10 space-y-8">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <span className="text-xs font-semibold text-[#D6AC62]">
                গঠনতন্ত্র ও শৃঙ্খলা
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#EDEFF3] tracking-tight">
                সমিতির মূল আর্থিক বিধিমালা
              </h2>
              <p className="text-xs sm:text-sm text-[#9AA4B2]">
                সকল সদস্যের জন্য সমভাবে প্রযোজ্য এবং শতভাগ বাধ্যতামূলক নিয়মসমূহ
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#2A2F3A]">
              <div className="py-5 md:py-0 md:pr-6 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[#5B8DEF]/15 text-[#5B8DEF] flex items-center justify-center">
                    <Coins className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold text-[#5B8DEF]">ধারা ৪.১.১</span>
                </div>
                <h3 className="text-base font-bold text-[#EDEFF3]">মাসিক কিস্তি ৫০০ ৳</h3>
                <p className="text-xs text-[#9AA4B2] leading-relaxed">
                  প্রতি মাসের <strong className="text-[#EDEFF3]">১২ তারিখের মধ্যে</strong> প্রত্যেক সদস্যের জন্য নির্ধারিত সঞ্চয় কিস্তি ৫০০ টাকা ব্যাংকে বা কোষাধ্যক্ষের নিকট জমাদান বাধ্যতামূলক।
                </p>
              </div>

              <div className="py-5 md:py-0 md:px-6 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[#F06A6A]/15 text-[#F06A6A] flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold text-[#F06A6A]">ধারা ৪.১.২</span>
                </div>
                <h3 className="text-base font-bold text-[#EDEFF3]">বিলম্ব জরিমানা ৫০ ৳</h3>
                <p className="text-xs text-[#9AA4B2] leading-relaxed">
                  ১২ তারিখের পরে কোনো সদস্য কিস্তি জমা দিলে মূল কিস্তির সাথে অতিরিক্ত{' '}
                  <strong className="text-[#EDEFF3]">৫০ টাকা বিলম্ব জরিমানা</strong> বাধ্যতামূলকভাবে কার্যকর হবে।
                </p>
              </div>

              <div className="py-5 md:py-0 md:pl-6 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[#D6AC62]/15 text-[#D6AC62] flex items-center justify-center">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold text-[#D6AC62]">ধারা ১.৩ ও ৩.৩</span>
                </div>
                <h3 className="text-base font-bold text-[#EDEFF3]">স্বচ্ছ হিসাব ও যৌথ কল্যাণ</h3>
                <p className="text-xs text-[#9AA4B2] leading-relaxed">
                  সকল জমার হিসাব ক্লাবের সুরক্ষিত পোর্টালে রিয়েলটাইমে সংরক্ষিত থাকে, যা প্রত্যেক সদস্য ব্যক্তিগত আইডি দিয়ে লগইন করে যাচাই করতে পারেন।
                </p>
              </div>
            </div>

            <div className="pt-2 flex justify-center">
              <Link
                to="/constitution"
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#5B8DEF] hover:bg-[#4B7DE0] text-[#0E1014] text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                <span>সম্পূর্ণ গঠনতন্ত্র ও ১১টি নিয়ম পড়ুন</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </SpotCard>
        </RevealSection>

        {/* 7. HOW TO SUBMIT CLUB CONTRIBUTIONS */}
        <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div>
            <span className="text-xs font-semibold text-[#D6AC62] block mb-1">
              অফিসিয়াল পেমেন্ট নির্দেশিকা · কোষাধ্যক্ষ ও ব্যাংক
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#EDEFF3] tracking-tight">
              সমিতির টাকা জমাদানের মাধ্যম ও নিয়মাবলি
            </h2>
            <p className="text-xs sm:text-sm text-[#9AA4B2] mt-1">
              মাসিক কিস্তি ও জরিমানার টাকা নিচের নির্ধারিত মোবাইল ব্যাংকিং বা সোনালী ব্যাংক অ্যাকাউন্টে জমা দিন
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Mobile Banking Card */}
            <SpotCard className="p-6 flex flex-col justify-between gap-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#F06A6A]/15 text-[#F06A6A] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-medium text-[#F06A6A] block">
                    bKash · Nagad · Rocket (Personal)
                  </span>
                  <h3 className="text-lg font-bold text-[#EDEFF3]">
                    Tanvir Khan (Treasurer)
                  </h3>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#121419] border border-[#2A2F3A] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-xs text-[#9AA4B2] block">মোবাইল ব্যাংকিং নম্বর</span>
                  <span className="text-lg sm:text-2xl font-extrabold font-mono text-[#EDEFF3] tracking-wide tabular-nums block truncate">
                    01959948542
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyText('01959948542', 'mobile')}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl bg-[#1F232C] border border-[#2A2F3A] text-[#EDEFF3] hover:border-[#5B8DEF] transition-colors cursor-pointer shrink-0"
                >
                  {copiedField === 'mobile' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#3FB984]" />
                      <span className="text-[#3FB984]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <p className="text-xs text-[#9AA4B2] leading-relaxed">
                <strong className="text-[#EDEFF3]">bKash / Nagad / Rocket</strong>-এ Send Money বা Cash In করার সময় অবশ্যই উত্তোলন খরচসহ পাঠাবেন।
              </p>
            </SpotCard>

            {/* Sonali Bank PLC Card */}
            <SpotCard className="p-6 flex flex-col justify-between gap-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#5B8DEF]/15 text-[#5B8DEF] flex items-center justify-center shrink-0">
                  <Landmark className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-medium text-[#5B8DEF] block">
                    Official Bank Deposit Account
                  </span>
                  <h3 className="text-lg font-bold text-[#EDEFF3]">Sonali Bank PLC</h3>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#121419] border border-[#2A2F3A] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-xs text-[#9AA4B2] block">ব্যাংক অ্যাকাউন্ট নম্বর</span>
                  <span className="text-lg sm:text-2xl font-extrabold font-mono text-[#3DD6C6] tracking-wide tabular-nums block truncate">
                    2102201027292
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyText('2102201027292', 'bank')}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl bg-[#1F232C] border border-[#2A2F3A] text-[#EDEFF3] hover:border-[#5B8DEF] transition-colors cursor-pointer shrink-0"
                >
                  {copiedField === 'bank' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#3FB984]" />
                      <span className="text-[#3FB984]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#9AA4B2]">
                <div>
                  <span className="block text-xs">শাখা (Branch)</span>
                  <span className="font-semibold text-[#EDEFF3]">
                    Bhedarganj Branch, Shariatpur
                  </span>
                </div>
                <div>
                  <span className="block text-xs">অ্যাকাউন্ট নাম (Account Name)</span>
                  <span className="font-semibold text-[#EDEFF3]">
                    jafor saikot dhali tanvir khan
                  </span>
                </div>
              </div>
            </SpotCard>
          </div>

          {/* Mandatory Payment Notes */}
          <div className="rounded-2xl bg-[#D6AC62]/10 border border-[#D6AC62]/35 p-5 flex items-start gap-3.5">
            <Info className="w-5 h-5 text-[#D6AC62] shrink-0 mt-0.5" />
            <div className="space-y-1.5 text-xs sm:text-sm text-[#EDEFF3]">
              <p className="font-bold text-[#D6AC62]">গুরুত্বপূর্ণ নির্দেশনা (Note):</p>
              <ul className="space-y-1 list-disc list-inside text-[#9AA4B2]">
                <li>
                  টাকা পাঠানোর (Send) পর অবশ্যই{' '}
                  <strong className="text-[#EDEFF3]">Treasurer (কোষাধ্যক্ষ)-এর সাথে inbox-এ confirm</strong>{' '}
                  করতে হবে।
                </li>
                <li>
                  <strong className="text-[#EDEFF3]">bKash / Nagad / Rocket</strong>-এ টাকা পাঠালে অবশ্যই{' '}
                  <strong className="text-[#EDEFF3]">খরচসহ (Send Charge সহ)</strong> পাঠাতে হবে, অন্যথায় তা বকেয়া হিসেবে consider করা হবে।
                </li>
              </ul>
            </div>
          </div>
        </RevealSection>

        {/* 8. BOTTOM CALL TO ACTION */}
        <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SpotCard className="p-8 sm:p-12 border-t-[#D6AC62]/40 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="space-y-3 text-center md:text-left">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#EDEFF3]">
                আপনার সদস্য হিসাব বিবরণী দেখুন
              </h2>
              <p className="text-sm text-[#9AA4B2] max-w-xl leading-relaxed">
                বন্ধুত্ব সমবায় সমিতির নিবন্ধিত সদস্যরা নিজস্ব পাসওয়ার্ড দিয়ে লগইন করে মাসিক কিস্তি স্থিতি, পরিশোধিত রসিদ ও বাৎসরিক বিবরণী যাচাই করতে পারেন।
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
              <Link
                to={canAccessAdmin ? '/admin/dashboard' : '/member/profile'}
                className="min-h-[48px] inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#5B8DEF] hover:bg-[#4B7DE0] text-[#0E1014] font-bold text-sm transition-colors whitespace-nowrap"
              >
                <span>{canAccessAdmin ? 'অ্যাডমিন কনসোলে যান' : 'আমার পোর্টাল ও হিসাব দেখুন'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </SpotCard>
        </RevealSection>

        <ProjectDetailModal
          project={selectedProject}
          onClose={() => setSelectedProject(null)}
        />
      </PageTransition>
    </div>
  );
};
