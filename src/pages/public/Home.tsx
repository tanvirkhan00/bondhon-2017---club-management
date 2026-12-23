import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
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
import { PageTransition, RevealSection, AnimatedNumber } from '../../components/ui/MotionPrimitives';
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
  Banknote,
  Landmark,
  Smartphone,
  Trophy,
  Copy,
  Check,
  Info,
  Briefcase,
  Eye,
  BookOpen,
} from 'lucide-react';
import crestImage from '../../assets/images/bondhon_club_crest_1793703027252.jpg';
import { BirthdayCelebrationCard } from '../../components/BirthdayCelebrationCard';
import { ProjectDetailModal } from '../../components/ProjectDetailModal';

export const Home: React.FC = () => {
  const { publicMembers, publicClubHighlights, clubProjects } = useClubData();
  const { isAuthenticated, isLoading: authLoading, canAccessAdmin, isAdmin } = useAuth();
  const [copiedField, setCopiedField] = useState<'mobile' | 'bank' | null>(null);
  const [selectedProject, setSelectedProject] = useState<ClubProject | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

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

  if (authLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center animate-pulse">
          <div className="lg:col-span-7 space-y-5">
            <div className="h-4 w-64 rounded bg-slate-200 dark:bg-[#17243C]" />
            <div className="h-12 w-3/4 rounded-xl bg-slate-200 dark:bg-[#17243C]" />
            <div className="h-5 w-full max-w-xl rounded bg-slate-200 dark:bg-[#17243C]" />
            <div className="h-11 w-48 rounded-xl bg-slate-200 dark:bg-[#17243C]" />
          </div>
          <div className="lg:col-span-5 flex justify-center">
            <div className="w-60 h-60 sm:w-72 sm:h-72 rounded-full bg-slate-200 dark:bg-[#17243C]" />
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <PageTransition className="min-h-[calc(100vh-8.5rem)] flex items-center py-12 sm:py-20">
        {/* Enterprise Private Portal Entrance (Mercury / Carta / Linear Inspired) */}
        <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6 text-left">
              <div className="text-xs font-mono font-medium text-[#4E5E78] dark:text-[#9BB0CD] flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="text-[#1D4ED8] dark:text-[#60A5FA] font-semibold">Bondhon 2017</span>
                <span aria-hidden="true">·</span>
                <span>Private Cooperative Portal</span>
              </div>

              <div className="space-y-2.5">
                <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-[#0F1B33] dark:text-white leading-[1.08] text-balance">
                  সদস্য পোর্টালে স্বাগতম
                </h1>
                <p className="text-xl sm:text-2xl font-bold text-[#1D4ED8] dark:text-[#60A5FA] text-balance">
                  বন্ধুত্ব সমবায় সমিতি · এস.এস.সি ব্যাচ ২০১৭
                </p>
              </div>

              <p className="text-base sm:text-lg text-[#4E5E78] dark:text-slate-300 leading-relaxed max-w-xl">
                এটি নিবন্ধিত সদস্যদের জন্য নির্ধারিত সুরক্ষিত ডিজিটাল ওয়ার্কস্পেস। সম্পূর্ণ তহবিল, প্রজেক্ট এবং ব্যক্তিগত হিসাব দেখতে অনুগ্রহ করে সাইন ইন করুন।
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 text-sm font-bold rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-sm hover:shadow-md transition-all group whitespace-nowrap shrink-0"
                >
                  <Lock className="w-4 h-4 text-[#D6AC62]" />
                  <span>সদস্য লগইন করুন</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </Link>

                <Link
                  to="/constitution"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold rounded-xl bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] hover:border-[#1D4ED8] text-[#0F1B33] dark:text-slate-100 transition-colors whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
                  <span>গঠনতন্ত্র পড়ুন</span>
                </Link>
              </div>

              <div className="pt-6 border-t border-[#DFE6F0] dark:border-[#233452] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#4E5E78] dark:text-[#9BB0CD]">
                <span>বন্ধুত্ব সমবায় সমিতি</span>
                <span aria-hidden="true">·</span>
                <span>এস.এস.সি ব্যাচ ২০১৭</span>
                <span aria-hidden="true">·</span>
                <span>শুধুমাত্র অনুমোদিত সদস্য</span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative overflow-hidden rounded-3xl bg-[#0F1B33] text-white p-8 sm:p-10 border border-[#223862] shadow-xl flex flex-col items-center text-center">
                <div
                  aria-hidden="true"
                  className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-[#1D4ED8]/25 blur-3xl pointer-events-none"
                />
                <div className="relative w-40 h-40 sm:w-48 sm:h-48 rounded-full p-2 bg-gradient-to-br from-[#18294A] via-[#0F1B33] to-[#1D4ED8] ring-2 ring-[#D6AC62]/50 shadow-lg">
                  <div className="w-full h-full rounded-full overflow-hidden bg-[#0F1B33]">
                    <img
                      src={crestImage}
                      alt="Bondhon 2017 Official Emblem"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover rounded-full"
                    />
                  </div>
                </div>

                <div className="relative mt-6 space-y-1">
                  <h2 className="text-xl font-extrabold tracking-tight text-white">
                    Bondhon 2017
                  </h2>
                  <p className="text-xs font-mono text-[#D6AC62]">
                    Member Access Workspace · Est. 2024
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </PageTransition>
    );
  }

  return (
    <PageTransition className="space-y-16 sm:space-y-24 pb-16">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-white dark:bg-[#111B2E] border-b border-[#DFE6F0] dark:border-[#233452] pt-10 sm:pt-16 pb-12 sm:pb-20">
        {/* Subtle architectural dot/grid line overlay */}
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.035] dark:opacity-[0.06] pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(#0F1B33 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-6 text-left">
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA] flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span>বন্ধুত্ব সমবায় সমিতি</span>
                <span className="text-[#D6AC62]">·</span>
                <span>এস.এস.সি ব্যাচ ২০১৭</span>
                <span className="text-[#D6AC62]">·</span>
                <span>স্থাপিত: ০১/০৪/২০২৪ ইং</span>
              </div>

              <div className="space-y-2">
                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#0F1B33] dark:text-white leading-[1.08]">
                  Bondhon 2017
                </h1>
                <p className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
                  বন্ধুত্ব সমবায় সমিতি
                </p>
              </div>

              <p className="text-base sm:text-lg text-[#4E5E78] dark:text-slate-300 leading-relaxed max-w-2xl">
                চরচান্দা খাসমহল বাজার ভিত্তিক এস.এস.সি ব্যাচ ২০১৭-এর সমবায় ও সামাজিক উন্নয়ন প্ল্যাটফর্ম। নিয়মিত সঞ্চয়, স্বচ্ছ ডিজিটাল হিসাবরক্ষণ ও পারস্পরিক আস্থার সম্মিলিত উদ্যোগ।
              </p>

              {/* CTA Group */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
                <Link
                  to="/members"
                  className="px-6 py-3.5 text-sm font-bold rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-2 group whitespace-nowrap"
                >
                  <Users className="w-4 h-4" />
                  <span>সদস্য তালিকা ({totalMembers})</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </Link>

                <Link
                  to={canAccessAdmin ? '/admin/dashboard' : '/member/profile'}
                  className="px-5 py-3.5 text-sm font-semibold rounded-xl bg-[#0F1B33] hover:bg-[#18294A] text-white transition-all flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Lock className="w-4 h-4 text-[#D6AC62]" />
                  <span>পোর্টাল ড্যাশবোর্ড</span>
                </Link>
              </div>

              {/* 4 Quantitative Key Metrics */}
              <div className="pt-6 border-t border-[#DFE6F0] dark:border-[#233452] grid grid-cols-2 sm:grid-cols-4 gap-5">
                <div>
                  <span className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0F1B33] dark:text-white tabular-nums block">
                    <AnimatedNumber value={totalMembers} />
                  </span>
                  <span className="text-xs text-[#4E5E78] dark:text-slate-400 font-medium">সক্রিয় সদস্য</span>
                </div>

                <div>
                  <span className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0369A1] dark:text-[#38BDF8] tabular-nums block">
                    ৳৫০০
                  </span>
                  <span className="text-xs text-[#4E5E78] dark:text-slate-400 font-medium">মাসিক কিস্তি / নাম</span>
                </div>

                <div>
                  <span className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0F1B33] dark:text-white tabular-nums block">
                    ১২ তারিখ
                  </span>
                  <span className="text-xs text-[#4E5E78] dark:text-slate-400 font-medium">জমার শেষ সময়</span>
                </div>

                <div>
                  <span className="text-2xl sm:text-3xl font-extrabold font-mono text-[#92600A] dark:text-[#F0C56E] tabular-nums block">
                    ১০০%
                  </span>
                  <span className="text-xs text-[#4E5E78] dark:text-slate-400 font-medium">স্বচ্ছ ডিজিটাল অডিট</span>
                </div>
              </div>
            </div>

            {/* Right Framed Crest Showcase */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="relative p-2 sm:p-8 max-w-full flex flex-col items-center">
                {/* Geometric Navy & Gold Medallion Ring */}
                <div className="relative w-56 h-56 sm:w-76 sm:h-76 rounded-full p-2.5 bg-gradient-to-br from-[#0F1B33] via-[#18294A] to-[#1D4ED8] ring-4 ring-[#D6AC62]/35 shadow-[0_24px_60px_-15px_rgba(20,36,58,0.28)]">
                  <div className="w-full h-full rounded-full overflow-hidden bg-[#0F1B33] p-1">
                    <img
                      src={crestImage}
                      alt="Bondhon 2017 Official Emblem"
                      className="w-full h-full object-cover rounded-full"
                    />
                  </div>
                </div>

                {/* Floating Cards (clean stacked/2-col below crest on < sm, corner-floating on sm+) */}
                <div className="mt-4 w-full grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5 sm:contents">
                  {/* Office Location Card */}
                  <div className="surface-card sm:absolute sm:bottom-1 sm:left-0 rounded-2xl p-2.5 sm:p-3.5 flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                      <MapPin className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[11px] sm:text-xs font-bold text-[#0F1B33] dark:text-white block truncate">
                        চরচান্দা খাসমহল বাজার
                      </span>
                      <span className="text-[10px] sm:text-[11px] text-[#4E5E78] dark:text-slate-400 block truncate">
                        সমিতির স্থায়ী কার্যালয়
                      </span>
                    </div>
                  </div>

                  {/* Verified Ledger Card */}
                  <div className="surface-card sm:absolute sm:top-2 sm:right-0 rounded-2xl p-2.5 sm:p-3 flex items-center gap-2 sm:gap-2.5 min-w-0">
                    <div className="w-8 h-8 sm:w-auto sm:h-auto rounded-xl bg-[#1D4ED8]/10 sm:bg-transparent flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-[#0F1B33] dark:text-white block truncate">
                        স্বচ্ছ আর্থিক হিসাব
                      </span>
                      <span className="text-[10px] text-[#4E5E78] dark:text-slate-400 block truncate">
                        যাচাইকৃত ডিজিটাল লেজার
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 1B. CELEBRATION BANNER (Only visible 2 days before through birthday date in BST) */}
      <BirthdayCelebrationCard />

      {/* 2. LIVE FINANCIAL HIGHLIGHTS & TOP FINE CONTRIBUTOR */}
      <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA] block mb-1">
              স্বচ্ছ তহবিল বিবরণী · লাইভ পরিসংখ্যান
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F1B33] dark:text-white tracking-tight">
              সমিতির মোট সংগ্রহ ও জরিমানা হিসাব
            </h2>
          </div>
          <Link
            to={isAuthenticated ? (canAccessAdmin ? '/admin/fines' : '/member/payment-history') : '/login'}
            className="text-xs sm:text-sm font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1 self-start sm:self-auto"
          >
            <span>বিস্তারিত লেজার দেখুন</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Card 1: Net Club Available Balance */}
          <div className="surface-card surface-card-hover rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#4E5E78] dark:text-slate-400">
                নিট বর্তমান তহবিল (Available Balance)
              </span>
              <div className="w-9 h-9 rounded-xl bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                <Banknote className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="text-3xl sm:text-4xl font-extrabold font-mono text-[#0369A1] dark:text-[#38BDF8] tabular-nums">
                {formatBDT(publicClubHighlights.netClubAvailableBalance)}
              </div>
              <p className="text-xs text-[#4E5E78] dark:text-slate-400 mt-2 font-mono tabular-nums">
                মোট সংগ্রহ: {formatBDT(publicClubHighlights.totalCollected)} (মূল:{' '}
                {formatBDT(publicClubHighlights.totalPrincipalCollected)} · জরিমানা:{' '}
                {formatBDT(publicClubHighlights.totalFineCollected)})
              </p>
              {(publicClubHighlights.totalBankCharges > 0 ||
                publicClubHighlights.totalClubExpenses > 0 ||
                publicClubHighlights.totalBankInterest > 0 ||
                activeProjCapital > 0 ||
                realizedProjPL !== 0) && (
                <p className="text-[11px] text-[#4E5E78] dark:text-slate-400 mt-1 font-mono tabular-nums leading-relaxed">
                  {publicClubHighlights.totalBankInterest > 0 && (
                    <span className="text-[#0369A1] dark:text-[#38BDF8] font-semibold">
                      +মুনাফা: {formatBDT(publicClubHighlights.totalBankInterest)}{' '}
                    </span>
                  )}
                  {(publicClubHighlights.totalBankCharges > 0 ||
                    publicClubHighlights.totalClubExpenses > 0) && (
                    <span className="text-rose-600 dark:text-rose-400 font-semibold">
                      -খরচ ও চার্জ:{' '}
                      {formatBDT(
                        publicClubHighlights.totalBankCharges +
                          publicClubHighlights.totalClubExpenses
                      )}{' '}
                    </span>
                  )}
                  {activeProjCapital > 0 && (
                    <span className="text-[#92600A] dark:text-[#F0C56E] font-semibold">
                      -প্রজেক্ট বিনিয়োগ: {formatBDT(activeProjCapital)}{' '}
                    </span>
                  )}
                  {realizedProjPL !== 0 && (
                    <span
                      className={`font-semibold ${
                        realizedProjPL >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {realizedProjPL >= 0 ? '+প্রজেক্ট লাভ: ' : '-প্রজেক্ট ক্ষতি: '}
                      {formatBDT(Math.abs(realizedProjPL))}
                    </span>
                  )}
                </p>
              )}
            </div>
          </div>

          {/* Card 2: Total Fine Collections */}
          <div className="surface-card surface-card-hover rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#4E5E78] dark:text-slate-400">
                মোট জরিমানা আদায় (Fine Collections)
              </span>
              <div className="w-9 h-9 rounded-xl bg-[#D6AC62]/15 text-[#92600A] dark:text-[#F0C56E] flex items-center justify-center shrink-0">
                <Coins className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="text-3xl sm:text-4xl font-extrabold font-mono text-[#92600A] dark:text-[#F0C56E] tabular-nums">
                {formatBDT(publicClubHighlights.totalFineCollected)}
              </div>
              <p className="text-xs text-[#4E5E78] dark:text-slate-400 mt-2">
                ১২ তারিখের পর বিলম্ব পরিশোধের জরিমানা (৳৫০/নাম) থেকে সংগৃহীত
              </p>
            </div>
          </div>

          {/* Card 3: Top Fine Contributor */}
          <div className="surface-card surface-card-hover rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#4E5E78] dark:text-slate-400">
                সর্বোচ্চ জরিমানা প্রদানকারী (Top Contributor)
              </span>
              <div className="w-9 h-9 rounded-xl bg-[#0F1B33]/10 dark:bg-[#18294A] text-[#0F1B33] dark:text-[#D6AC62] flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5" />
              </div>
            </div>

            {publicClubHighlights.topFineContributors.length > 0 ? (
              <div className="space-y-3">
                {(() => {
                  const top = publicClubHighlights.topFineContributors[0];
                  return (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-full overflow-hidden bg-slate-100 dark:bg-[#18294A] ring-2 ring-[#D6AC62]/50 shrink-0 flex items-center justify-center">
                          {top.profile_image_url ? (
                            <img
                              src={top.profile_image_url}
                              alt={top.full_name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-xs font-bold text-[#0F1B33] dark:text-slate-200">
                              {top.full_name.substring(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[#0F1B33] dark:text-white truncate">
                            {top.full_name}
                          </h3>
                          <span className="text-[11px] font-mono text-[#4E5E78] dark:text-slate-400 block">
                            {top.member_code} · {top.fined_months} মাস
                          </span>
                        </div>
                      </div>
                      <span className="font-mono font-extrabold text-lg text-[#0F1B33] dark:text-[#D6AC62] tabular-nums shrink-0">
                        {formatBDT(top.total_fine_paid)}
                      </span>
                    </div>
                  );
                })()}

                {publicClubHighlights.topFineContributors.length > 1 && (
                  <div className="pt-2.5 border-t border-[#DFE6F0] dark:border-[#233452] space-y-1 text-[11px] text-[#4E5E78] dark:text-slate-400">
                    {publicClubHighlights.topFineContributors.slice(1, 3).map((runner, idx) => (
                      <div key={runner.member_id} className="flex items-center justify-between gap-2">
                        <span className="truncate">
                          {idx + 2}. {runner.full_name} ({runner.member_code})
                        </span>
                        <span className="font-mono font-semibold text-[#0F1B2E] dark:text-slate-200 tabular-nums shrink-0">
                          {formatBDT(runner.total_fine_paid)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div>
                <div className="text-base font-bold text-[#0F1B33] dark:text-slate-200">
                  এখনো কোনো জরিমানা রেকর্ড নেই
                </div>
                <p className="text-xs text-[#4E5E78] dark:text-slate-400 mt-1">
                  সকল সদস্য সময়মতো মাসিক সঞ্চয় কিস্তি পরিশোধ করেছেন।
                </p>
              </div>
            )}
          </div>
        </div>
      </RevealSection>

      {/* 3. EXECUTIVE COMMITTEE BOARD */}
      <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-[#92600A] dark:text-[#F0C56E] mb-1">
              <Crown className="w-4 h-4" />
              <span>ব্যবস্থাপনা কমিটি · ধারা ৩.১</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F1B33] dark:text-white tracking-tight">
              কার্যনির্বাহী পরিষদ
            </h2>
            <p className="text-sm text-[#4E5E78] dark:text-slate-400 mt-1">
              বন্ধুত্ব সমবায় সমিতির নীতি নির্ধারণ ও আর্থিক পরিচালনা পরিষদ
            </p>
          </div>
        </div>

        {/* Clean Executive Cards (Zero pill sandwiches) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {executiveMembers.map((officer) => (
            <Link
              key={officer.id}
              to={`/members/${encodeURIComponent(officer.member_code)}`}
              className="surface-card surface-card-hover rounded-2xl p-5 flex items-center gap-4 group"
            >
              <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full overflow-hidden ring-2 ring-[#D6AC62] bg-[#0F1B33] shrink-0">
                {officer.profile_image_url ? (
                  <img
                    src={officer.profile_image_url}
                    alt={officer.full_name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-bold text-white">
                    {officer.full_name.substring(0, 2).toUpperCase()}
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-[11px] font-mono font-bold text-[#92600A] dark:text-[#F0C56E] truncate">
                  {officer.member_code} · {officer.designation}
                </div>
                <h3 className="font-bold text-[#0F1B33] dark:text-white text-base truncate group-hover:text-[#1D4ED8] dark:group-hover:text-[#60A5FA] transition-colors">
                  {officer.full_name}
                </h3>
                <p className="text-xs text-[#4E5E78] dark:text-slate-400">
                  কার্যনির্বাহী পরিষদ · প্রোফাইল দেখুন
                </p>
              </div>
            </Link>
          ))}
        </div>
      </RevealSection>

      {/* 4. OUR PROJECTS — CLUB JOINT INVESTMENTS & ASSETS */}
      <RevealSection id="our-projects" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA] mb-1">
              <Briefcase className="w-4 h-4" />
              <span>আমাদের প্রজেক্ট ও বিনিয়োগ · Our Projects</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F1B33] dark:text-white tracking-tight">
              আমাদের যৌথ প্রজেক্টসমূহ ({clubProjects.length})
            </h2>
            <p className="text-sm text-[#4E5E78] dark:text-slate-400 mt-1">
              ক্লাবের তহবিল থেকে ক্রয়কৃত সম্পদ ও ব্যবসাভিত্তিক যৌথ বিনিয়োগের স্বচ্ছ হিসাব — বিস্তারিত দেখতে প্রজেক্টে ক্লিক করুন
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            <Link
              to={isAuthenticated ? '/member/projects' : '/login'}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] hover:border-[#1D4ED8] text-xs font-bold text-[#0F1B33] dark:text-slate-100 transition-colors whitespace-nowrap"
            >
              <TrendingUp className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
              <span>লাভ ও খরচ পোর্টাল (P&amp;L)</span>
              <ChevronRight className="w-4 h-4" />
            </Link>

            {isAdmin && (
              <Link
                to="/admin/projects"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold transition-colors whitespace-nowrap"
              >
                <span>প্রজেক্ট পরিচালনা করুন</span>
              </Link>
            )}
          </div>
        </div>

        {/* Summary Strip */}
        {clubProjects.length > 0 && (
          <div className="surface-card rounded-2xl px-5 py-4 grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono tabular-nums">
            <div>
              <span className="text-[11px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                মোট বিনিয়োগ (Total Invested)
              </span>
              <span className="text-base sm:text-lg font-extrabold text-[#0F1B33] dark:text-white">
                {formatBDT(publicClubHighlights.totalProjectInvested || 0)}
              </span>
            </div>
            <div>
              <span className="text-[11px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                চলমান বিনিয়োগ (Active Capital)
              </span>
              <span className="text-base sm:text-lg font-extrabold text-[#92600A] dark:text-[#F0C56E]">
                {formatBDT(publicClubHighlights.activeProjectsCapital || 0)}
              </span>
            </div>
            <div>
              <span className="text-[11px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                মোট বিক্রয় / আয় (Returns)
              </span>
              <span className="text-base sm:text-lg font-extrabold text-[#0369A1] dark:text-[#38BDF8]">
                {formatBDT(publicClubHighlights.totalProjectRevenue || 0)}
              </span>
            </div>
            <div>
              <span className="text-[11px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                নিট লাভ / ক্ষতি (Net P&amp;L)
              </span>
              <span
                className={`text-base sm:text-lg font-extrabold ${
                  realizedProjPL >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {realizedProjPL >= 0
                  ? `+${formatBDT(realizedProjPL)}`
                  : `-${formatBDT(Math.abs(realizedProjPL))}`}
              </span>
            </div>
          </div>
        )}

        {/* Project Cards Grid */}
        {clubProjects.length === 0 ? (
          <div className="surface-card rounded-3xl p-8 sm:p-10 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center">
              <Briefcase className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-[#0F1B33] dark:text-white">
              যৌথ বিনিয়োগ প্রজেক্ট শীঘ্রই যুক্ত হচ্ছে
            </h3>
            <p className="text-xs sm:text-sm text-[#4E5E78] dark:text-slate-400 max-w-lg mx-auto leading-relaxed">
              বন্ধুত্ব সমবায় সমিতির তহবিল থেকে গরু পালন, কৃষি বা ব্যবসাভিত্তিক কোনো প্রজেক্ট শুরু হলে এখানে তার ছবি, ক্রয়ের তারিখ, মূল্য এবং লাভ-ক্ষতির সম্পূর্ণ হিসাব প্রকাশিত হবে।
            </p>
            {isAdmin && (
              <Link
                to="/admin/projects"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold transition-colors"
              >
                <span>অ্যাডমিন প্যানেল থেকে প্রথম প্রজেক্ট যোগ করুন</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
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

              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => setSelectedProject(project)}
                  className="surface-card surface-card-hover rounded-2xl overflow-hidden text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="relative aspect-[16/10] bg-[#EFF3F9] dark:bg-[#17243C] overflow-hidden flex items-center justify-center">
                      {renderImg && !failedImages[project.id] ? (
                        <img
                          src={renderImg}
                          alt={project.name}
                          referrerPolicy="no-referrer"
                          onError={() => setFailedImages((prev) => ({ ...prev, [project.id]: true }))}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-2 text-[#4E5E78] dark:text-[#9BB0CD]">
                          <Briefcase className="w-8 h-8 text-[#1D4ED8] dark:text-[#60A5FA]" />
                          <span className="text-xs font-semibold">{catMeta.bnLabel}</span>
                        </div>
                      )}
                    </div>

                    <div className="p-5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span className="text-[#4E5E78] dark:text-[#9BB0CD] truncate">
                          {catMeta.bnLabel} · {formatDate(project.purchase_date)}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md border font-bold shrink-0 ${stMeta.toneClass}`}>
                          {stMeta.bnLabel}
                        </span>
                      </div>

                      <h3 className="text-base sm:text-lg font-extrabold text-[#0F1B33] dark:text-white group-hover:text-[#1D4ED8] dark:group-hover:text-[#60A5FA] transition-colors line-clamp-1">
                        {project.name}
                      </h3>

                      <p className="text-xs sm:text-sm text-[#4E5E78] dark:text-slate-300 line-clamp-2 leading-relaxed min-h-[38px]">
                        {project.description || 'বিস্তারিত বিবরণ ও খরচের হিসাব দেখতে ক্লিক করুন।'}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 py-3.5 border-t border-[#DFE6F0] dark:border-[#233452] bg-[#EFF3F9]/55 dark:bg-[#0D172B]/55 flex items-center justify-between gap-3 font-mono tabular-nums">
                    <div>
                      <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                        ক্রয় ও মোট খরচ
                      </span>
                      <span className="text-sm font-extrabold text-[#0F1B33] dark:text-white">
                        {formatBDT(m.totalCost)}
                      </span>
                    </div>

                    <div className="text-right">
                      {m.isSettled ? (
                        <>
                          <span className="text-[10px] font-sans text-[#4E5E78] dark:text-[#9BB0CD] block">
                            নিট লাভ / ক্ষতি
                          </span>
                          <span
                            className={`text-sm font-extrabold ${
                              m.netProfitLoss >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {m.netProfitLoss >= 0
                              ? `+${formatBDT(m.netProfitLoss)}`
                              : `-${formatBDT(Math.abs(m.netProfitLoss))}`}
                          </span>
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-sans font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
                          <Eye className="w-3.5 h-3.5" />
                          <span>বিস্তারিত দেখুন</span>
                        </span>
                      )}
                    </div>
                  </div>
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
            <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA] mb-1">
              <Users className="w-4 h-4" />
              <span>আজ ও আগামী · এস.এস.সি ব্যাচ ২০১৭</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F1B33] dark:text-white tracking-tight">
              সম্মানিত সদস্যবৃন্দ ({totalMembers})
            </h2>
            <p className="text-sm text-[#4E5E78] dark:text-slate-400 mt-1">
              বন্ধুত্ব সমবায় সমিতি (এস.এস.সি ব্যাচ ২০১৭)-এর সকল {totalMembers} জন সম্মানিত ও সক্রিয় সদস্যের পরিচিতি
            </p>
          </div>

          <Link
            to="/members"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B33] dark:text-slate-100 text-xs font-bold hover:border-[#1D4ED8] transition-colors self-start sm:self-auto"
          >
            <span>সম্পূর্ণ ডিরেক্টরি দেখুন ({totalMembers})</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {publicMembers.slice(0, 12).map((member) => {
            const isExec = member.designation && !member.designation.toLowerCase().startsWith('member');

            return (
              <Link
                key={member.id}
                to={`/members/${encodeURIComponent(member.member_code)}`}
                className="surface-card surface-card-hover rounded-2xl p-4 text-center flex flex-col items-center group"
              >
                <div
                  className={`w-16 h-16 rounded-full overflow-hidden mb-3 bg-slate-100 dark:bg-[#17243C] ${
                    isExec ? 'ring-2 ring-[#D6AC62]' : 'ring-1 ring-[#1D4ED8]/40'
                  }`}
                >
                  {member.profile_image_url ? (
                    <img
                      src={member.profile_image_url}
                      alt={member.full_name}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs font-bold text-[#0F1B33] dark:text-slate-200">
                      {member.full_name.substring(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>

                <span className="font-mono text-[10px] text-[#4E5E78] dark:text-slate-400 font-bold">
                  {member.member_code}
                </span>

                <h4 className="font-bold text-[#0F1B33] dark:text-slate-100 text-xs truncate max-w-full mt-0.5 group-hover:text-[#1D4ED8] dark:group-hover:text-[#60A5FA] transition-colors">
                  {member.full_name}
                </h4>

                <span
                  className={`text-[10px] font-semibold truncate max-w-full mt-0.5 ${
                    isExec ? 'text-[#92600A] dark:text-[#F0C56E]' : 'text-[#1D4ED8] dark:text-[#60A5FA]'
                  }`}
                >
                  {isExec ? member.designation?.split('(')[0] : 'সদস্য'}
                </span>
              </Link>
            );
          })}
        </div>
      </RevealSection>

      {/* 6. CONSTITUTION FINANCIAL PILLARS */}
      <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="surface-card rounded-3xl p-6 sm:p-10 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
              গঠনতন্ত্র ও শৃঙ্খলা
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F1B33] dark:text-white tracking-tight">
              সমিতির মূল আর্থিক বিধিমালা
            </h2>
            <p className="text-xs sm:text-sm text-[#4E5E78] dark:text-slate-400">
              সকল সদস্যের জন্য সমভাবে প্রযোজ্য এবং শতভাগ বাধ্যতামূলক নিয়মসমূহ
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center">
                  <Coins className="w-5 h-5" />
                </div>
                <span className="text-xs font-mono font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
                  ধারা ৪.১.১
                </span>
              </div>
              <h3 className="text-base font-bold text-[#0F1B33] dark:text-white">
                মাসিক কিস্তি ৫০০ ৳
              </h3>
              <p className="text-xs text-[#4E5E78] dark:text-slate-300 leading-relaxed">
                প্রতি মাসের <strong className="text-[#0F1B2E] dark:text-white">১২ তারিখের মধ্যে</strong> প্রত্যেক সদস্যের জন্য নির্ধারিত সঞ্চয় কিস্তি ৫০০ টাকা ব্যাংকে বা কোষাধ্যক্ষের নিকট জমাদান বাধ্যতামূলক।
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-700 dark:text-rose-400 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <span className="text-xs font-mono font-bold text-rose-700 dark:text-rose-400">
                  ধারা ৪.১.২
                </span>
              </div>
              <h3 className="text-base font-bold text-[#0F1B33] dark:text-white">
                বিলম্ব জরিমানা ৫০ ৳
              </h3>
              <p className="text-xs text-[#4E5E78] dark:text-slate-300 leading-relaxed">
                ১২ তারিখের পরে কোনো সদস্য কিস্তি জমা দিলে মূল কিস্তির সাথে অতিরিক্ত <strong className="text-[#0F1B2E] dark:text-white">৫০ টাকা বিলম্ব জরিমানা</strong> বাধ্যতামূলকভাবে কার্যকর হইবে।
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-[#D6AC62]/15 text-[#92600A] dark:text-[#F0C56E] flex items-center justify-center">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <span className="text-xs font-mono font-bold text-[#92600A] dark:text-[#F0C56E]">
                  ধারা ১.৩ ও ৩.৩
                </span>
              </div>
              <h3 className="text-base font-bold text-[#0F1B33] dark:text-white">
                স্বচ্ছ হিসাব ও যৌথ কল্যাণ
              </h3>
              <p className="text-xs text-[#4E5E78] dark:text-slate-300 leading-relaxed">
                সকল জমার হিসাব ক্লাবের সুরক্ষিত পোর্টালে রিয়েলটাইমে সংরক্ষিত থাকে, যা প্রত্যেক সদস্য ব্যক্তিগত আইডি দিয়ে লগইন করে যাচাই করতে পারেন।
              </p>
            </div>
          </div>

          <div className="pt-2 flex justify-center">
            <Link
              to="/constitution"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-bold transition-colors shadow-xs"
            >
              <BookOpen className="w-4 h-4" />
              <span>সম্পূর্ণ গঠনতন্ত্র ও ১১টি নিয়ম পড়ুন</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </RevealSection>

      {/* 7. HOW TO SUBMIT CLUB CONTRIBUTIONS */}
      <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA] block mb-1">
            অফিসিয়াল পেমেন্ট নির্দেশিকা · কোষাধ্যক্ষ ও ব্যাংক
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F1B33] dark:text-white tracking-tight">
            সমিতির টাকা জমাদানের মাধ্যম ও নিয়মাবলি
          </h2>
          <p className="text-xs sm:text-sm text-[#4E5E78] dark:text-slate-400 mt-1">
            মাসিক কিস্তি ও জরিমানার টাকা নিচের নির্ধারিত মোবাইল ব্যাংকিং বা সোনালী ব্যাংক অ্যাকাউন্টে জমা দিন
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Mobile Banking Card */}
          <div className="surface-card rounded-2xl p-6 flex flex-col justify-between gap-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-rose-500/10 text-rose-700 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400 block">
                  bKash · Nagad · Rocket (Personal)
                </span>
                <h3 className="text-lg font-bold text-[#0F1B33] dark:text-white">
                  Tanvir Khan (Treasurer)
                </h3>
              </div>
            </div>

            <div className="p-3.5 sm:p-4 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] text-[#4E5E78] dark:text-slate-400 block">মোবাইল ব্যাংকিং নম্বর</span>
                <span className="text-lg sm:text-2xl font-extrabold font-mono text-[#0F1B33] dark:text-white tracking-wide tabular-nums block truncate">
                  01959948542
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopyText('01959948542', 'mobile')}
                className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-2 text-xs font-semibold rounded-lg bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B2E] dark:text-slate-200 hover:border-[#1D4ED8] transition-colors cursor-pointer shrink-0"
              >
                {copiedField === 'mobile' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                    <span className="text-[#1D4ED8] dark:text-[#60A5FA]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <p className="text-xs text-[#4E5E78] dark:text-slate-400 leading-relaxed">
              <strong className="text-[#0F1B2E] dark:text-slate-200">bKash / Nagad / Rocket</strong>-এ Send Money বা Cash In করার সময় অবশ্যই উত্তোলন খরচসহ পাঠাবেন।
            </p>
          </div>

          {/* Sonali Bank PLC Card */}
          <div className="surface-card rounded-2xl p-6 flex flex-col justify-between gap-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA] block">
                  Official Bank Deposit Account
                </span>
                <h3 className="text-lg font-bold text-[#0F1B33] dark:text-white">
                  Sonali Bank PLC
                </h3>
              </div>
            </div>

            <div className="p-3.5 sm:p-4 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] text-[#4E5E78] dark:text-slate-400 block">ব্যাংক অ্যাকাউন্ট নম্বর</span>
                <span className="text-lg sm:text-2xl font-extrabold font-mono text-[#0369A1] dark:text-[#38BDF8] tracking-wide tabular-nums block truncate">
                  2102201027292
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopyText('2102201027292', 'bank')}
                className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-2 text-xs font-semibold rounded-lg bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B2E] dark:text-slate-200 hover:border-[#1D4ED8] transition-colors cursor-pointer shrink-0"
              >
                {copiedField === 'bank' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                    <span className="text-[#1D4ED8] dark:text-[#60A5FA]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#4E5E78] dark:text-slate-400">
              <div>
                <span className="text-[#4E5E78] dark:text-slate-400 block text-[11px]">শাখা (Branch)</span>
                <span className="font-semibold text-[#0F1B2E] dark:text-slate-200">
                  Bhedarganj Branch, Shariatpur
                </span>
              </div>
              <div>
                <span className="text-[#4E5E78] dark:text-slate-400 block text-[11px]">অ্যাকাউন্ট নাম (Account Name)</span>
                <span className="font-semibold text-[#0F1B2E] dark:text-slate-200">
                  jafor saikot dhali tanvir khan
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Mandatory Payment Notes */}
        <div className="rounded-2xl bg-[#D6AC62]/12 dark:bg-[#D6AC62]/10 border border-[#D6AC62]/40 p-5 flex items-start gap-3.5">
          <Info className="w-5 h-5 text-[#92600A] dark:text-[#F0C56E] shrink-0 mt-0.5" />
          <div className="space-y-1.5 text-xs sm:text-sm text-[#0F1B2E] dark:text-slate-200">
            <p className="font-bold text-[#0F1B33] dark:text-[#D6AC62]">গুরুত্বপূর্ণ নির্দেশনা (Note):</p>
            <ul className="space-y-1 list-disc list-inside text-[#0F1B2E]/90 dark:text-slate-300">
              <li>
                টাকা পাঠানোর (Send) পর অবশ্যই <strong>Treasurer (কোষাধ্যক্ষ)-এর সাথে inbox-এ confirm</strong> করতে হবে।
              </li>
              <li>
                <strong>bKash / Nagad / Rocket</strong>-এ টাকা পাঠালে অবশ্যই <strong>খরচসহ (Send Charge সহ)</strong> পাঠাতে হবে, অন্যথায় তা বকেয়া হিসেবে consider করা হবে।
              </li>
            </ul>
          </div>
        </div>
      </RevealSection>

      {/* 8. BOTTOM CALL TO ACTION */}
      <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-8 sm:p-12 bg-gradient-to-br from-[#0F1B33] via-[#18294A] to-[#0F1B33] text-white rounded-3xl shadow-xl border border-[#223862] flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-3 text-center md:text-left">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              আপনার সদস্য হিসাব বিবরণী দেখুন
            </h2>
            <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
              বন্ধুত্ব সমবায় সমিতির নিবন্ধিত সদস্যরা নিজস্ব পাসওয়ার্ড দিয়ে লগইন করে মাসিক কিস্তি স্থিতি, পরিশোধিত রসিদ ও বাৎসরিক বিবরণী যাচাই করতে পারেন।
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
            <Link
              to={canAccessAdmin ? '/admin/dashboard' : '/member/profile'}
              className="px-6 py-3 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm transition-colors shadow-md whitespace-nowrap"
            >
              {canAccessAdmin ? 'অ্যাডমিন কনসোলে যান' : 'আমার পোর্টাল ও হিসাব দেখুন'}
            </Link>
          </div>
        </div>
      </RevealSection>

      <ProjectDetailModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
      />
    </PageTransition>
  );
};

