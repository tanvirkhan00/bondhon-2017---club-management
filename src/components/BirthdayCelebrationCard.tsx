import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { useClubData } from '../hooks/useClubData';
import { INITIAL_MEMBERS } from '../lib/mockData';
import { formatBirthdayMonthDay } from '../utils/birthdayUtils';
import crestImage from '../assets/images/bondhon_club_crest_1793703027252.jpg';
import { ArrowUpRight, Cake } from 'lucide-react';

const FALLBACK_AVATAR_BY_CODE = new Map(
  INITIAL_MEMBERS.filter((m) => m.profile_image_url).map((m) => [
    m.member_code.toUpperCase(),
    m.profile_image_url as string,
  ])
);

const MONTH_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export const BirthdayCelebrationCard: React.FC = () => {
  const { upcomingBirthdayHighlights } = useClubData();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Strictly visible only from 2 days prior through birthday date (0 <= days_until <= 2)
  const celebrations = upcomingBirthdayHighlights.filter(
    (b) => b.days_until >= 0 && b.days_until <= 2
  );

  if (celebrations.length === 0) {
    return null;
  }

  const hasBirthdayToday = celebrations.some((c) => c.days_until === 0);

  return (
    <section
      aria-label="Club Birthday Celebrations"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
    >
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#FFFDF8] via-white to-[#F2F6FC] dark:from-[#0E182B] dark:via-[#12203A] dark:to-[#0C1526] border border-[#E6DAC2] dark:border-[#D6AC62]/30 shadow-[0_24px_60px_-24px_rgba(15,27,51,0.16)] dark:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)]"
      >
        {/* Minimalist Champagne Botanical / Geometric Line Accent */}
        <svg
          aria-hidden="true"
          viewBox="0 0 320 220"
          fill="none"
          className="pointer-events-none absolute -top-6 -right-6 w-64 h-44 text-[#D6AC62]/20 dark:text-[#D6AC62]/15"
        >
          <circle cx="240" cy="60" r="88" stroke="currentColor" strokeWidth="1" />
          <circle cx="240" cy="60" r="56" stroke="currentColor" strokeWidth="0.75" strokeDasharray="4 6" />
          <path d="M120 24 C170 50, 210 110, 290 140" stroke="currentColor" strokeWidth="0.9" />
          <path d="M180 12 C210 56, 250 90, 310 92" stroke="currentColor" strokeWidth="0.7" />
        </svg>

        {/* Refined Top Accent Rule */}
        <div className="h-[3px] w-full bg-gradient-to-r from-[#C89B4F] via-[#1D4ED8] to-[#0369A1]" />

        <div className="relative p-4 sm:p-8 lg:p-10">
          {/* Editorial Section Bar */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-6 border-b border-[#EAE2D3] dark:border-[#233452]">
            <div className="space-y-1">
              <p className="text-xs font-mono font-semibold text-[#9A6B16] dark:text-[#F0C56E] tracking-wide">
                Bondhon 2017 Celebration · বন্ধুত্বের শুভেচ্ছা
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F1B33] dark:text-white [text-wrap:balance]">
                {hasBirthdayToday
                  ? 'Celebrating Today With Bondhon 2017'
                  : 'Upcoming Club Birthday Celebration'}
              </h2>
            </div>

            <span className="text-xs font-mono text-[#4E5E78] dark:text-[#9BB0CD] tabular-nums">
              Bangladesh Standard Time (BST)
            </span>
          </div>

          {/* 1 Celebrant: Asymmetric Editorial Portrait Spotlight | 2+ Celebrants: Hairline Lookbook */}
          {celebrations.length === 1 ? (
            (() => {
              const person = celebrations[0];
              const isToday = person.days_until === 0;
              const firstName = person.full_name.trim().split(/\s+/)[0] || person.full_name;
              const dateLabel = formatBirthdayMonthDay(person.birth_month, person.birth_day, true);
              const shortMonth =
                MONTH_SHORT[Math.max(0, Math.min(11, person.birth_month - 1))] || '';
              const dayDigits = String(person.birth_day).padStart(2, '0');
              const timingLabel = isToday
                ? 'Today · শুভ জন্মদিন'
                : person.days_until === 1
                ? 'Tomorrow'
                : 'In 2 Days';

              const resolvedAvatar = !failedImages[person.id]
                ? (person.profile_image_url || '').trim() ||
                  FALLBACK_AVATAR_BY_CODE.get((person.member_code || '').toUpperCase()) ||
                  crestImage
                : crestImage;

              return (
                <div className="pt-7 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                  {/* Editorial Tribute Copy (Left 7 cols) */}
                  <div className="lg:col-span-7 space-y-5">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono">
                      <span className="font-bold text-[#9A6B16] dark:text-[#F0C56E]">
                        {timingLabel}
                      </span>
                      <span className="text-[#CBD5E1] dark:text-white/25" aria-hidden="true">/</span>
                      <span className="font-semibold text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums">
                        {dateLabel}
                      </span>
                      <span className="text-[#CBD5E1] dark:text-white/25" aria-hidden="true">/</span>
                      <span className="text-[#4E5E78] dark:text-[#9BB0CD]">{person.member_code}</span>
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0F1B33] dark:text-white leading-[1.12] [text-wrap:balance]">
                        {isToday
                          ? `Happy Birthday, ${person.full_name}`
                          : `Early Wishes for ${person.full_name}`}
                      </h3>
                      <p className="text-sm sm:text-base font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                        {person.designation || 'Member'}
                      </p>
                    </div>

                    <p className="text-sm sm:text-[15px] text-[#3F4E66] dark:text-slate-300 leading-relaxed max-w-xl">
                      {isToday
                        ? `শুভ জন্মদিন, ${firstName}! এস.এস.সি ব্যাচ ২০১৭ (বন্ধুত্ব সমবায় সমিতি)-এর সকল বন্ধুর পক্ষ থেকে জানাই আন্তরিক ভালোবাসা, সুস্বাস্থ্য ও দীর্ঘায়ু কামনা।`
                        : `আর মাত্র ${
                            person.days_until === 1 ? '১ দিন' : '২ দিন'
                          } পর আমাদের প্রিয় বন্ধু ${firstName}-এর জন্মদিন। বন্ধন ২০১৭ পরিবারের পক্ষ থেকে রইল আগাম শুভেচ্ছা।`}
                    </p>

                    <div className="pt-1 flex flex-wrap items-center gap-4">
                      <Link
                        to={`/members/${encodeURIComponent(person.member_code)}`}
                        className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2.5 rounded-xl bg-[#0F1B33] hover:bg-[#18294A] dark:bg-[#D6AC62] dark:hover:bg-[#E2BA72] text-white dark:text-[#0F1B33] text-xs font-bold shadow-xs transition-colors whitespace-nowrap"
                      >
                        <span>View Member Profile</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </Link>
                      <Link
                        to="/members"
                        className="text-xs font-semibold text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#1D4ED8] dark:hover:text-white transition-colors whitespace-nowrap"
                      >
                        Browse All Members
                      </Link>
                    </div>
                  </div>

                  {/* Editorial Portrait & Monolith Date Frame (Right 5 cols) */}
                  <div className="lg:col-span-5 flex items-center justify-center lg:justify-end">
                    <div className="flex flex-wrap xs:flex-nowrap items-end justify-center gap-4 sm:gap-6">
                      {/* Large 4:5 Portrait */}
                      <div className="relative w-36 h-44 sm:w-52 sm:h-64 rounded-2xl overflow-hidden ring-1 ring-[#D6AC62]/60 shadow-[0_22px_45px_-16px_rgba(15,27,51,0.28)] bg-[#EFF3F9] dark:bg-[#17243C] shrink-0">
                        <img
                          src={resolvedAvatar}
                          alt={person.full_name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) =>
                              prev[person.id] ? prev : { ...prev, [person.id]: true }
                            )
                          }
                          className="w-full h-full object-cover object-top"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#09101D]/80 via-[#09101D]/30 to-transparent"
                        />
                        <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-white">
                          <span className="text-[11px] font-mono font-semibold text-[#F0C56E] tabular-nums">
                            {isToday ? 'Today' : `In ${person.days_until}d`}
                          </span>
                          <Cake className="w-4 h-4 text-[#F0C56E]" />
                        </div>
                      </div>

                      {/* Unboxed Vertical Date Column */}
                      <div className="pb-2 pl-5 border-l border-[#E6DAC2] dark:border-[#233452] space-y-1">
                        <span className="text-xs font-mono font-bold tracking-widest text-[#9A6B16] dark:text-[#F0C56E] block">
                          {shortMonth}
                        </span>
                        <span className="text-4xl sm:text-5xl font-extrabold font-mono tabular-nums text-[#0F1B33] dark:text-white leading-none block">
                          {dayDigits}
                        </span>
                        <span className="text-[11px] font-mono text-[#4E5E78] dark:text-[#9BB0CD] block pt-1">
                          {isToday ? 'Birthday' : 'Upcoming'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <div
              className={`pt-6 grid gap-y-6 md:gap-y-0 ${
                celebrations.length === 2
                  ? 'grid-cols-1 md:grid-cols-2 md:divide-x'
                  : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 lg:divide-x'
              } divide-y md:divide-y-0 divide-[#EAE2D3] dark:divide-[#233452]`}
            >
              {celebrations.map((person, idx) => {
                const isToday = person.days_until === 0;
                const dateLabel = formatBirthdayMonthDay(
                  person.birth_month,
                  person.birth_day,
                  true
                );
                const timingLabel = isToday
                  ? 'Today · শুভ জন্মদিন'
                  : person.days_until === 1
                  ? 'Tomorrow'
                  : 'In 2 Days';

                const resolvedAvatar = !failedImages[person.id]
                  ? (person.profile_image_url || '').trim() ||
                    FALLBACK_AVATAR_BY_CODE.get((person.member_code || '').toUpperCase()) ||
                    crestImage
                  : crestImage;

                return (
                  <Link
                    key={person.id}
                    to={`/members/${encodeURIComponent(person.member_code)}`}
                    className={`group flex items-center gap-4 sm:gap-5 py-2 md:py-1 ${
                      idx > 0 ? 'pt-6 md:pt-1 md:pl-6' : ''
                    } md:pr-6 transition-opacity`}
                  >
                    <div className="relative w-20 h-24 sm:w-22 sm:h-26 rounded-2xl overflow-hidden ring-1 ring-[#D6AC62]/65 bg-[#EFF3F9] dark:bg-[#17243C] shrink-0 shadow-sm">
                      <img
                        src={resolvedAvatar}
                        alt={person.full_name}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) =>
                            prev[person.id] ? prev : { ...prev, [person.id]: true }
                          )
                        }
                        className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-mono">
                        <span className="font-bold text-[#9A6B16] dark:text-[#F0C56E]">
                          {timingLabel}
                        </span>
                        <span className="text-[#CBD5E1] dark:text-white/25" aria-hidden="true">·</span>
                        <span className="font-semibold text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums">
                          {dateLabel}
                        </span>
                      </div>

                      <h3 className="text-lg font-extrabold text-[#0F1B33] dark:text-white truncate group-hover:text-[#1D4ED8] dark:group-hover:text-[#F0C56E] transition-colors">
                        {person.full_name}
                      </h3>

                      <p className="text-xs text-[#4E5E78] dark:text-[#9BB0CD] truncate">
                        {person.member_code} · {person.designation || 'Member'}
                      </p>

                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] pt-1">
                        <span>View Profile</span>
                        <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </motion.div>
    </section>
  );
};
