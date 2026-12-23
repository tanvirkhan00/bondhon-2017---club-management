import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageTransition, RevealSection } from '../../components/ui/MotionPrimitives';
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
} from 'lucide-react';
import crestImage from '../../assets/images/bondhon_club_crest_1793703027252.jpg';

const OFFICIAL_RULES_IMAGE = '/assets/aistudio/Club_Form_2.jpg_8a210a26.jpeg';

interface ConstitutionClause {
  number: string;
  bnNumber: string;
  title: string;
  body: string;
  highlight?: 'blue' | 'amber' | 'rose';
}

const CONSTITUTION_CLAUSES: ConstitutionClause[] = [
  {
    number: '1',
    bnNumber: '১',
    title: 'সংগঠনের মেয়াদ ও জমাকৃত অর্থের স্থায়িত্ব',
    body: 'আমাদের সংগঠনের মেয়াদ ৫ বছর। সুতরাং এই সময়কালের আগে কারো জমাকৃত টাকা ফেরতযোগ্য নয়।',
    highlight: 'blue',
  },
  {
    number: '2',
    bnNumber: '২',
    title: '৫ বছর পর শেয়ার ফেরত ও নিলাম পদ্ধতি',
    body: 'যদি কোনো সদস্য ৫ বছরের পর তার শেয়ার ফেরত চায়, তাহলে তার শেয়ার নিলামের মাধ্যমে সংগঠনের সদস্যদের মধ্যে ক্রয় করে তার জমাকৃত টাকা ফেরত দেওয়া হবে। সংগঠন সরাসরি টাকা ফেরত দিতে বাধ্য থাকিবে না।',
  },
  {
    number: '3',
    bnNumber: '৩',
    title: 'নতুন সদস্য যোগদান ও বিনিয়োগের লভ্যাংশ নীতি',
    body: 'যদি মধ্যবর্তী সময়ে নতুন কোনো সদস্য যোগদান করিতে চায়, তাহলে বিগত দিনের সকল বকেয়া পরিশোধ করে যোগদান করিতে হইবে এবং তার যোগদানকৃত তারিখের আগে বিনিয়োগকৃত খাতের লভ্যাংশ পাইবে না। যোগদানের তারিখের পরে বিনিয়োগকৃত খাত হইতে সকলের সমান লভ্যাংশ পাইবে।',
    highlight: 'amber',
  },
  {
    number: '4',
    bnNumber: '৪',
    title: 'ব্যক্তিগত শৃঙ্খলা ও নিরপেক্ষতা',
    body: 'আমাদের সংগঠনের এক সদস্য আরেক সদস্যের সহিত ব্যক্তিগত আক্রোশ বা সমস্যা সংগঠনের সমস্যা বলে গণ্য হইবে না। ইহা তাদের একান্ত ব্যক্তিগত ব্যাপার।',
  },
  {
    number: '5',
    bnNumber: '৫',
    title: 'মাসিক চাঁদা জমার সময় ও মাধ্যম',
    body: 'প্রত্যেক সদস্যকে ইংরেজি মাসের ১২ তারিখের মধ্যে তার চাঁদা (প্রতি শেয়ারে ৳৫০০) ক্যাশিয়ারকে বুঝিয়ে দিতে হইবে। যদি কোনো সদস্য বিকাশ, নগদ, রকেট ইত্যাদি মাধ্যমে টাকা পাঠায়, তাহলে তাহার খরচসহ পাঠাইতে হইবে।',
    highlight: 'blue',
  },
  {
    number: '6',
    bnNumber: '৬',
    title: 'বিলম্ব জরিমানা ও ২০ তারিখের পর দ্বিগুণ নিয়ম',
    body: 'যদি কোনো সদস্য ইংরেজি মাসের ১২ তারিখের মধ্যে তার চাঁদা পরিশোধ করতে ব্যর্থ হন, তাহলে ৫০ টাকা জরিমানাসহ (প্রতি শেয়ারে) তার চাঁদা উক্ত মাসের ২০ তারিখের মধ্যে বাধ্যতামূলকভাবে দিতে হবে। অন্যথায় ২০ তারিখের পরে প্রতিদিন তার জরিমানা দুই গুণ হইতে থাকিবে।',
    highlight: 'rose',
  },
  {
    number: '7',
    bnNumber: '৭',
    title: 'লাভ ও লোকসানের সমান অংশীদারিত্ব',
    body: 'সংগঠনের মূল ভিত্তি হলো লাভ-লস। সুতরাং লাভের ভাগের পাশাপাশি লসের ভাগও সবাইকে (শেয়ার অনুপাতে) নিতে হইবে।',
  },
  {
    number: '8',
    bnNumber: '৮',
    title: 'নমিনি ও উত্তরাধিকার সুরক্ষা',
    body: 'কোনো সদস্যের মৃত্যু হলে তার শেয়ার ও প্রাপ্য অর্থ তার নির্ধারিত নমিনিকে বুঝিয়ে দেওয়া হবে।',
  },
  {
    number: '9',
    bnNumber: '৯',
    title: 'জরুরি আর্থিক সহায়তা ও কল্যাণ তহবিল',
    body: 'সংগঠনের কোনো সদস্যের আর্থিক সাহায্যের প্রয়োজন হলে কর্তৃপক্ষ অবস্থা বুঝে প্রয়োজনীয় ব্যবস্থা গ্রহণ করিবে।',
  },
  {
    number: '10',
    bnNumber: '১০',
    title: 'পরিচালনা কমিটির সিদ্ধান্তের প্রতি শ্রদ্ধা',
    body: 'পরিচালনা কমিটি দ্বারা গৃহীত সকল সিদ্ধান্ত সকল সদস্যের সম্মানের সহিত গ্রহণ করিতে হইবে।',
  },
  {
    number: '11',
    bnNumber: '১১',
    title: 'সদস্যের অঙ্গীকারনামা',
    body: '“আমি উপরে লিখিত সকল নিয়ম পড়ে, বুঝে এবং মেনে সদস্য হওয়ার জন্য সজ্ঞানে স্বাক্ষর করিলাম।”',
    highlight: 'amber',
  },
];

export const Constitution: React.FC = () => {
  const [showOriginalScan, setShowOriginalScan] = useState(false);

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
                বন্ধুত্ব সমবায় সমিতির গঠনতন্ত্র
              </h1>
              <p className="text-xs sm:text-sm text-[#4E5E78] dark:text-slate-300">
                Bondhon 2017 (এস.এস.সি ব্যাচ ২০১৭) · চরচান্দা খাসমহল বাজার · স্থাপিত: ০১/০৪/২০২৪ ইং
              </p>
            </div>
          </div>

          {/* Quick Policy Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-[#DFE6F0] dark:border-[#233452]">
            <div className="rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
                <Coins className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                <span>মাসিক চাঁদা</span>
              </div>
              <p className="text-base font-extrabold font-mono text-[#0F1B33] dark:text-white mt-1">
                ৳৫০০ / শেয়ার
              </p>
            </div>
            <div className="rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
                <Calendar className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#38BDF8]" />
                <span>শেষ তারিখ</span>
              </div>
              <p className="text-base font-extrabold font-mono text-[#0F1B33] dark:text-white mt-1">
                প্রতি মাসের ১২ তারিখ
              </p>
            </div>
            <div className="rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                <span>বিলম্ব জরিমানা</span>
              </div>
              <p className="text-base font-extrabold font-mono text-rose-700 dark:text-rose-400 mt-1">
                ৳৫০ / শেয়ার
              </p>
            </div>
            <div className="rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
                <Scale className="w-3.5 h-3.5 text-[#92600A] dark:text-[#F0C56E]" />
                <span>সংগঠনের মেয়াদ</span>
              </div>
              <p className="text-base font-extrabold font-mono text-[#0F1B33] dark:text-white mt-1">
                ৫ বছর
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

      {/* 11 Official Clauses */}
      <RevealSection className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#92600A] dark:text-[#F0C56E]">
              সদস্যদের জন্য প্রযোজ্য ১১টি ধারা
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F1B33] dark:text-white mt-0.5">
              সমিতির নিয়মাবলী ও অঙ্গীকারনামা
            </h2>
          </div>
          <span className="text-xs text-[#4E5E78] dark:text-[#9BB0CD] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
            <span>সকল সদস্যের জন্য সমভাবে বাধ্যতামূলক</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CONSTITUTION_CLAUSES.map((clause) => {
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

            return (
              <article
                key={clause.number}
                className={`surface-card rounded-2xl p-5 space-y-2.5 ${accentClass} ${
                  clause.number === '11' ? 'md:col-span-2' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`w-8 h-8 rounded-xl font-bold font-mono text-sm flex items-center justify-center shrink-0 ${badgeClass}`}
                  >
                    {clause.bnNumber}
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

      {/* Authorized Signatures Footer Block */}
      <RevealSection className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="surface-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
              <Users className="w-4 h-4" />
              <span>কার্যনির্বাহী অনুমোদন</span>
            </div>
            <p className="text-xs sm:text-sm text-[#4E5E78] dark:text-slate-300 leading-relaxed">
              সদস্যের স্বাক্ষরকৃত ভর্তি ফর্মে প্রদত্ত সকল তথ্য সত্য ও নির্ভুল বলে গণ্য হবে। সংবিধান বহির্ভূত কোনো কাজে লিপ্ত থাকার প্রমাণ পাওয়া গেলে সদস্যপদ বাতিল বলে গণ্য হইবে।
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-[#DFE6F0] dark:border-[#233452] max-w-2xl mx-auto text-center">
            <div className="space-y-1">
              <div className="w-36 mx-auto border-b border-dashed border-[#94A3B8] dark:border-[#475569] pb-1 mb-2" />
              <p className="text-sm font-bold text-[#0F1B33] dark:text-white">সৈকত ঢালী</p>
              <p className="text-xs text-[#4E5E78] dark:text-[#9BB0CD]">সেক্রেটারি · Bondhon 2017</p>
            </div>
            <div className="space-y-1">
              <div className="w-36 mx-auto border-b border-dashed border-[#94A3B8] dark:border-[#475569] pb-1 mb-2" />
              <p className="text-sm font-bold text-[#0F1B33] dark:text-white">মোঃ জাফর ইকবাল</p>
              <p className="text-xs text-[#4E5E78] dark:text-[#9BB0CD]">সভাপতি · Bondhon 2017</p>
            </div>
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
