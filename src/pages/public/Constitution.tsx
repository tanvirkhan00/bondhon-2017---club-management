import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { PageTransition, RevealSection } from '../../components/ui/MotionPrimitives';
import { SpotCard } from '../../components/admin/analytics/AnalyticsPrimitives';
import {
  CLUB_CONFIG_EVENT,
  fetchClubFormConfigRemote,
  loadClubFormConfig,
  toBengaliNumber,
} from '../../utils/clubConfigStore';
import { ClubFormConfig } from '../../types';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Coins,
  AlertTriangle,
  Scale,
  Users,
  ShieldCheck,
  FileText,
  Eye,
  Download,
  UserPlus,
} from 'lucide-react';
import crestImage from '../../assets/images/bondhon_club_crest_1793703027252.jpg';

const OFFICIAL_RULES_IMAGE = '/assets/aistudio/Club_Form_2.jpg_8a210a26.jpeg';

export const Constitution: React.FC = () => {
  const [showOriginalScan, setShowOriginalScan] = useState(false);
  const [config, setConfig] = useState<ClubFormConfig>(() => loadClubFormConfig());

  useEffect(() => {
    void fetchClubFormConfigRemote().then((next) => setConfig(next));
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<ClubFormConfig>).detail;
      if (detail) setConfig(detail);
      else setConfig(loadClubFormConfig());
    };
    window.addEventListener(CLUB_CONFIG_EVENT, onUpdated);
    return () => window.removeEventListener(CLUB_CONFIG_EVENT, onUpdated);
  }, []);

  const clauses = config.ruleClauses || [];
  const signatories = config.signatories || [];

  return (
    <PageTransition className="pb-16 space-y-10 sm:space-y-12 bg-[#0E1014] text-[#EDEFF3]">
      {/* Header Banner */}
      <section className="relative overflow-hidden bg-[#121419] border-b border-[#2A2F3A] py-10 sm:py-14">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-semibold text-[#9AA4B2] hover:text-[#5B8DEF] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>হোম পেজে ফিরে যান</span>
            </Link>

            <button
              type="button"
              onClick={() => setShowOriginalScan((prev) => !prev)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#171A21] border border-[#2A2F3A] hover:border-[#5B8DEF]/50 text-xs font-semibold text-[#EDEFF3] transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4 text-[#5B8DEF]" />
              <span>{showOriginalScan ? 'মূল স্ক্যান কপি লুকান' : 'মূল স্বাক্ষরিত স্ক্যান কপি দেখুন'}</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden ring-2 ring-[#D6AC62]/65 bg-[#171A21] shrink-0 shadow-md">
              <img
                src={crestImage}
                alt="Bondhon 2017 Crest"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold uppercase tracking-wider text-[#D6AC62]">
                <BookOpen className="w-4 h-4" />
                <span>Official Constitution · গঠনতন্ত্র ও বিধিমালা</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#EDEFF3]">
                {config.clubName} — গঠনতন্ত্র
              </h1>
              <p className="text-xs sm:text-sm text-[#9AA4B2]">
                {config.clubSubtitle} · {config.address} · স্থাপিত: {config.establishedDate}
              </p>
            </div>
          </div>

          {/* Quick Policy Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 pt-4 border-t border-[#2A2F3A]">
            <div className="rounded-xl bg-[#171A21] border border-[#2A2F3A] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#9AA4B2]">
                <Coins className="w-3.5 h-3.5 text-[#5B8DEF]" />
                <span>মাসিক চাঁদা</span>
              </div>
              <p className="text-sm sm:text-base font-bold font-mono text-[#EDEFF3] mt-1.5">
                ৳{toBengaliNumber(config.monthlyFeePerShare)} / শেয়ার
              </p>
            </div>
            <div className="rounded-xl bg-[#171A21] border border-[#2A2F3A] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#9AA4B2]">
                <Calendar className="w-3.5 h-3.5 text-[#3DD6C6]" />
                <span>শেষ তারিখ</span>
              </div>
              <p className="text-sm sm:text-base font-bold font-mono text-[#EDEFF3] mt-1.5">
                মাসের {toBengaliNumber(config.dueDeadlineDay)} তারিখ
              </p>
            </div>
            <div className="rounded-xl bg-[#171A21] border border-[#2A2F3A] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#9AA4B2]">
                <AlertTriangle className="w-3.5 h-3.5 text-[#F06A6A]" />
                <span>বিলম্ব জরিমানা</span>
              </div>
              <p className="text-sm sm:text-base font-bold font-mono text-[#F06A6A] mt-1.5">
                ৳{toBengaliNumber(config.lateFinePerShare)} / শেয়ার
              </p>
            </div>
            <div className="rounded-xl bg-[#D6AC62]/10 border border-[#D6AC62]/30 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#D6AC62]">
                <UserPlus className="w-3.5 h-3.5" />
                <span>ভর্তি / নাম বৃদ্ধি ফি</span>
              </div>
              <p className="text-sm sm:text-base font-bold font-mono text-[#D6AC62] mt-1.5">
                ৳{toBengaliNumber(config.admissionFeePerShare)}
              </p>
            </div>
            <div className="col-span-2 lg:col-span-1 rounded-xl bg-[#171A21] border border-[#2A2F3A] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#9AA4B2]">
                <Scale className="w-3.5 h-3.5 text-[#9B8CFF]" />
                <span>সংগঠনের মেয়াদ</span>
              </div>
              <p className="text-sm sm:text-base font-bold font-mono text-[#EDEFF3] mt-1.5">
                {toBengaliNumber(config.tenureYears)} বছর
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Optional Original Scanned Document View */}
      <AnimatePresence>
        {showOriginalScan && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8"
          >
            <SpotCard className="rounded-2xl p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-[#EDEFF3] flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#5B8DEF]" />
                    <span>মূল স্ক্যানকৃত গঠনতন্ত্র ও নিয়মাবলী (পৃষ্ঠা ২)</span>
                  </h2>
                  <p className="text-xs text-[#9AA4B2]">
                    Bondhon 2017 অফিসিয়াল সদস্য ভর্তি ফর্মের মূল নিয়মাবলী
                  </p>
                </div>
                <a
                  href={OFFICIAL_RULES_IMAGE}
                  download="Bondhon_2017_Constitution_Rules.jpg"
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#5B8DEF] hover:bg-[#4A7DE0] text-white text-xs font-semibold transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>ডাউনলোড করুন</span>
                </a>
              </div>
              <div className="rounded-xl overflow-hidden border border-[#2A2F3A] bg-white">
                <img
                  src={OFFICIAL_RULES_IMAGE}
                  alt="Bondhon 2017 Official Constitution Rules Scan"
                  className="w-full h-auto object-contain"
                />
              </div>
            </SpotCard>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Dynamic Official Clauses */}
      <RevealSection className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#D6AC62]">
              সদস্যদের জন্য প্রযোজ্য {toBengaliNumber(clauses.length)}টি ধারা
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-[#EDEFF3] mt-0.5">
              {config.rulesTitle}
            </h2>
          </div>
          <span className="text-xs text-[#9AA4B2] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#3FB984]" />
            <span>সকল সদস্যের জন্য সমভাবে বাধ্যতামূলক</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {clauses.map((clause, idx) => {
            const accentClass =
              clause.highlight === 'rose'
                ? 'border-l-4 border-l-[#F06A6A]'
                : clause.highlight === 'amber'
                  ? 'border-l-4 border-l-[#D6AC62]'
                  : clause.highlight === 'blue'
                    ? 'border-l-4 border-l-[#5B8DEF]'
                    : '';

            const badgeClass =
              clause.highlight === 'rose'
                ? 'bg-[#F06A6A]/15 text-[#F06A6A]'
                : clause.highlight === 'amber'
                  ? 'bg-[#D6AC62]/15 text-[#D6AC62]'
                  : 'bg-[#5B8DEF]/15 text-[#5B8DEF]';

            const isOddLast = idx === clauses.length - 1 && clauses.length % 2 === 1;

            return (
              <SpotCard
                key={clause.id}
                className={`rounded-2xl p-5 space-y-2.5 ${accentClass} ${
                  isOddLast ? 'md:col-span-2' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`w-8 h-8 rounded-xl font-bold font-mono text-sm flex items-center justify-center shrink-0 ${badgeClass}`}
                  >
                    {clause.bnNumber || toBengaliNumber(clause.number)}
                  </span>
                  <div className="space-y-1 min-w-0">
                    <h3 className="text-sm sm:text-base font-bold text-[#EDEFF3] leading-snug">
                      {clause.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#9AA4B2] leading-relaxed">
                      {clause.body}
                    </p>
                  </div>
                </div>
              </SpotCard>
            );
          })}
        </div>
      </RevealSection>

      {/* Authorized Signatures Footer Block */}
      <RevealSection className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <SpotCard className="rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#5B8DEF]">
              <Users className="w-4 h-4" />
              <span>কার্যনির্বাহী অনুমোদন</span>
            </div>
            <p className="text-xs sm:text-sm text-[#9AA4B2] leading-relaxed">
              সদস্যের স্বাক্ষরকৃত ভর্তি ফর্মে প্রদত্ত সকল তথ্য সত্য ও নির্ভুল বলে গণ্য হবে। সংবিধান বহির্ভূত কোনো কাজে লিপ্ত থাকার প্রমাণ পাওয়া গেলে সদস্যপদ বাতিল বলে গণ্য হবে।
            </p>
          </div>

          <div
            className={`grid grid-cols-1 gap-6 pt-4 border-t border-[#2A2F3A] max-w-3xl mx-auto text-center ${
              signatories.length >= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
            }`}
          >
            {signatories.map((s) => (
              <div key={s.id} className="space-y-1">
                <div className="w-36 mx-auto border-b border-dashed border-[#2A2F3A] pb-1 mb-2" />
                <p className="text-sm font-bold text-[#EDEFF3]">{s.name}</p>
                <p className="text-xs text-[#9AA4B2]">
                  {s.role} · Bondhon 2017
                </p>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#2A2F3A] flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-xl bg-[#1F232C] border border-[#2A2F3A] hover:border-[#5B8DEF]/50 text-xs font-semibold text-[#EDEFF3] transition-colors"
            >
              হোম পেজে যান
            </Link>
            <Link
              to="/login"
              className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-xl bg-[#5B8DEF] hover:bg-[#4A7DE0] text-white text-xs font-semibold transition-colors"
            >
              সদস্য পোর্টালে লগইন করুন
            </Link>
          </div>
        </SpotCard>
      </RevealSection>
    </PageTransition>
  );
};
