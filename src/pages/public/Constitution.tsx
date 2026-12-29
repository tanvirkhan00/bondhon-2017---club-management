import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageTransition, RevealSection } from '../../components/ui/MotionPrimitives';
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
    <PageTransition className="pb-16 space-y-10 sm:space-y-12">
      {/* Header Banner */}
      <section className="relative overflow-hidden bg-white dark:bg-[#111B2E] border-b border-[#DFE6F0] dark:border-[#233452] py-10 sm:py-14">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>হোম পেজে ফিরে যান</span>
            </Link>

            <button
              type="button"
              onClick={() => setShowOriginalScan((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] text-xs font-semibold text-[#0F1B33] dark:text-slate-100 hover:border-[#1D4ED8] transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
              <span>{showOriginalScan ? 'মূল স্ক্যান কপি লুকান' : 'মূল স্বাক্ষরিত স্ক্যান কপি দেখুন'}</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden ring-2 ring-[#D6AC62]/60 bg-[#0F1B33] shrink-0 shadow-md">
              <img
                src={crestImage}
                alt="Bondhon 2017 Crest"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Official Constitution · গঠনতন্ত্র ও বিধিমালা</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0F1B33] dark:text-white">
                {config.clubName} — গঠনতন্ত্র
              </h1>
              <p className="text-xs sm:text-sm text-[#4E5E78] dark:text-slate-300">
                {config.clubSubtitle} · {config.address} · স্থাপিত: {config.establishedDate}
              </p>
            </div>
          </div>

          {/* Quick Policy Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 pt-4 border-t border-[#DFE6F0] dark:border-[#233452]">
            <div className="rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
                <Coins className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                <span>মাসিক চাঁদা</span>
              </div>
              <p className="text-sm sm:text-base font-extrabold font-mono text-[#0F1B33] dark:text-white mt-1">
                ৳{toBengaliNumber(config.monthlyFeePerShare)} / শেয়ার
              </p>
            </div>
            <div className="rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
                <Calendar className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#38BDF8]" />
                <span>শেষ তারিখ</span>
              </div>
              <p className="text-sm sm:text-base font-extrabold font-mono text-[#0F1B33] dark:text-white mt-1">
                মাসের {toBengaliNumber(config.dueDeadlineDay)} তারিখ
              </p>
            </div>
            <div className="rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                <span>বিলম্ব জরিমানা</span>
              </div>
              <p className="text-sm sm:text-base font-extrabold font-mono text-rose-700 dark:text-rose-400 mt-1">
                ৳{toBengaliNumber(config.lateFinePerShare)} / শেয়ার
              </p>
            </div>
            <div className="rounded-xl bg-[#FFFBEB] dark:bg-[#D6AC62]/10 border border-[#D6AC62]/40 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#92600A] dark:text-[#F0C56E]">
                <UserPlus className="w-3.5 h-3.5" />
                <span>ভর্তি / নাম বৃদ্ধি ফি</span>
              </div>
              <p className="text-sm sm:text-base font-extrabold font-mono text-[#92600A] dark:text-[#F0C56E] mt-1">
                ৳{toBengaliNumber(config.admissionFeePerShare)}
              </p>
            </div>
            <div className="col-span-2 lg:col-span-1 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
                <Scale className="w-3.5 h-3.5 text-[#92600A] dark:text-[#F0C56E]" />
                <span>সংগঠনের মেয়াদ</span>
              </div>
              <p className="text-sm sm:text-base font-extrabold font-mono text-[#0F1B33] dark:text-white mt-1">
                {toBengaliNumber(config.tenureYears)} বছর
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Optional Original Scanned Document View */}
      {showOriginalScan && (
        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="surface-card rounded-2xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[#0F1B33] dark:text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
                  <span>মূল স্ক্যানকৃত গঠনতন্ত্র ও নিয়মাবলী (পৃষ্ঠা ২)</span>
                </h2>
                <p className="text-xs text-[#4E5E78] dark:text-[#9BB0CD]">
                  Bondhon 2017 অফিসিয়াল সদস্য ভর্তি ফর্মের মূল নিয়মাবলী
                </p>
              </div>
              <a
                href={OFFICIAL_RULES_IMAGE}
                download="Bondhon_2017_Constitution_Rules.jpg"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>ডাউনলোড করুন</span>
              </a>
            </div>
            <div className="rounded-xl overflow-hidden border border-[#DFE6F0] dark:border-[#233452] bg-white">
              <img
                src={OFFICIAL_RULES_IMAGE}
                alt="Bondhon 2017 Official Constitution Rules Scan"
                className="w-full h-auto object-contain"
              />
            </div>
          </div>
        </section>
      )}

      {/* Dynamic Official Clauses */}
      <RevealSection className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#92600A] dark:text-[#F0C56E]">
              সদস্যদের জন্য প্রযোজ্য {toBengaliNumber(clauses.length)}টি ধারা
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F1B33] dark:text-white mt-0.5">
              {config.rulesTitle}
            </h2>
          </div>
          <span className="text-xs text-[#4E5E78] dark:text-[#9BB0CD] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
            <span>সকল সদস্যের জন্য সমভাবে বাধ্যতামূলক</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {clauses.map((clause, idx) => {
            const accentClass =
              clause.highlight === 'rose'
                ? 'border-l-4 border-l-rose-500'
                : clause.highlight === 'amber'
                  ? 'border-l-4 border-l-[#D6AC62]'
                  : clause.highlight === 'blue'
                    ? 'border-l-4 border-l-[#1D4ED8]'
                    : '';

            const badgeClass =
              clause.highlight === 'rose'
                ? 'bg-rose-500/12 text-rose-700 dark:text-rose-400'
                : clause.highlight === 'amber'
                  ? 'bg-[#D6AC62]/20 text-[#92600A] dark:text-[#F0C56E]'
                  : 'bg-[#1D4ED8]/12 text-[#1D4ED8] dark:text-[#60A5FA]';

            const isOddLast = idx === clauses.length - 1 && clauses.length % 2 === 1;

            return (
              <article
                key={clause.id}
                className={`surface-card rounded-2xl p-5 space-y-2.5 ${accentClass} ${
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
                    <h3 className="text-sm sm:text-base font-bold text-[#0F1B33] dark:text-white leading-snug">
                      {clause.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#4E5E78] dark:text-slate-300 leading-relaxed">
                      {clause.body}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </RevealSection>

      {/* Dynamic Authorized Signatures Footer Block */}
      <RevealSection className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="surface-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
              <Users className="w-4 h-4" />
              <span>কার্যনির্বাহী অনুমোদন</span>
            </div>
            <p className="text-xs sm:text-sm text-[#4E5E78] dark:text-slate-300 leading-relaxed">
              সদস্যের স্বাক্ষরকৃত ভর্তি ফর্মে প্রদত্ত সকল তথ্য সত্য ও নির্ভুল বলে গণ্য হবে। সংবিধান বহির্ভূত কোনো কাজে লিপ্ত থাকার প্রমাণ পাওয়া গেলে সদস্যপদ বাতিল বলে গণ্য হবে।
            </p>
          </div>

          <div
            className={`grid grid-cols-1 gap-6 pt-4 border-t border-[#DFE6F0] dark:border-[#233452] max-w-3xl mx-auto text-center ${
              signatories.length >= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
            }`}
          >
            {signatories.map((s) => (
              <div key={s.id} className="space-y-1">
                <div className="w-36 mx-auto border-b border-dashed border-[#94A3B8] dark:border-[#475569] pb-1 mb-2" />
                <p className="text-sm font-bold text-[#0F1B33] dark:text-white">{s.name}</p>
                <p className="text-xs text-[#4E5E78] dark:text-[#9BB0CD]">
                  {s.role} · Bondhon 2017
                </p>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#DFE6F0] dark:border-[#233452] flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="px-5 py-2.5 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] text-xs font-bold text-[#0F1B33] dark:text-slate-100 hover:border-[#1D4ED8] transition-colors"
            >
              হোম পেজে যান
            </Link>
            <Link
              to="/login"
              className="px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold transition-colors"
            >
              সদস্য পোর্টালে লগইন করুন
            </Link>
          </div>
        </div>
      </RevealSection>
    </PageTransition>
  );
};
