import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Member } from '../types';
import { useClubData } from '../hooks/useClubData';
import {
  computeDaysUntilBirthday,
  extractMonthDayFromDob,
  formatBirthdayMonthDay,
} from '../utils/birthdayUtils';
import crestImage from '../assets/images/bondhon_club_crest_1793703027252.jpg';
import { Cake } from 'lucide-react';

interface PersonalBirthdayWishCardProps {
  member: Member;
}

const MONTH_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export const PersonalBirthdayWishCard: React.FC<PersonalBirthdayWishCardProps> = ({ member }) => {
  const { upcomingBirthdayHighlights } = useClubData();
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [member.id, member.profile_image_url]);

  const personalBirthday = useMemo(() => {
    if (member.status !== 'active') return null;

    const parsed = extractMonthDayFromDob(member.date_of_birth);
    if (parsed) {
      const { daysUntil } = computeDaysUntilBirthday(parsed.month, parsed.day);
      if (daysUntil >= 0 && daysUntil <= 2) {
        return {
          birth_month: parsed.month,
          birth_day: parsed.day,
          days_until: daysUntil,
        };
      }
      return null;
    }

    const matched = upcomingBirthdayHighlights.find(
      (b) => b.id === member.id && b.days_until >= 0 && b.days_until <= 2
    );
    return matched || null;
  }, [member.status, member.date_of_birth, member.id, upcomingBirthdayHighlights]);

  if (!personalBirthday) {
    return null;
  }

  const firstName = member.full_name.trim().split(/\s+/)[0] || member.full_name;
  const isToday = personalBirthday.days_until === 0;
  const dateLabel = formatBirthdayMonthDay(
    personalBirthday.birth_month,
    personalBirthday.birth_day,
    true
  );
  const shortMonth =
    MONTH_SHORT[Math.max(0, Math.min(11, personalBirthday.birth_month - 1))] || '';
  const dayDigits = String(personalBirthday.birth_day).padStart(2, '0');

  const avatarUrl = !imgFailed ? (member.profile_image_url || '').trim() || crestImage : crestImage;

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      aria-label="Personal Birthday Wishes"
      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#FFFBF2] via-white to-[#F2F6FC] dark:from-[#0F1B33] dark:via-[#142340] dark:to-[#0C1526] border border-[#E2D0AB] dark:border-[#D6AC62]/35 shadow-[0_20px_50px_-24px_rgba(15,27,51,0.16)] dark:shadow-[0_22px_50px_-20px_rgba(0,0,0,0.6)]"
    >
      {/* Delicate Champagne Linework */}
      <svg
        aria-hidden="true"
        viewBox="0 0 280 200"
        fill="none"
        className="pointer-events-none absolute -right-4 -top-4 w-56 h-40 text-[#D6AC62]/25 dark:text-[#D6AC62]/15"
      >
        <circle cx="220" cy="40" r="76" stroke="currentColor" strokeWidth="1" />
        <circle cx="220" cy="40" r="48" stroke="currentColor" strokeWidth="0.75" strokeDasharray="3 5" />
        <path d="M110 18 C165 44, 210 92, 275 110" stroke="currentColor" strokeWidth="0.85" />
      </svg>

      {/* Top Editorial Accent */}
      <div className="h-[3px] w-full bg-gradient-to-r from-[#C89B4F] via-[#F0C56E] to-[#1D4ED8]" />

      <div className="relative p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
        {/* Left: Personal Keepsake Letter */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono">
            <span className="font-bold text-[#9A6B16] dark:text-[#F0C56E]">
              Personal Birthday Keepsake
            </span>
            <span className="text-[#CBD5E1] dark:text-white/25" aria-hidden="true">·</span>
            <span className="font-semibold text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums">
              {dateLabel}
            </span>
            <span className="text-[#CBD5E1] dark:text-white/25" aria-hidden="true">·</span>
            <span className="text-[#4E5E78] dark:text-[#9BB0CD] tabular-nums">
              {isToday ? 'Happy Birthday Today' : `In ${personalBirthday.days_until} ${personalBirthday.days_until === 1 ? 'Day' : 'Days'}`}
            </span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F1B33] dark:text-white leading-tight [text-wrap:balance]">
            {isToday
              ? `শুভ জন্মদিন, ${firstName}!`
              : `জন্মদিনের আগাম শুভেচ্ছা, ${firstName}!`}
          </h2>

          <p className="text-sm sm:text-[15px] text-[#3F4E66] dark:text-slate-200 leading-relaxed max-w-2xl">
            {isToday
              ? `বন্ধুত্ব সমবায় সমিতি (এস.এস.সি ব্যাচ ২০১৭)-এর সকল বন্ধুর পক্ষ থেকে আপনার জন্মদিনে জানাই আন্তরিক ভালোবাসা ও শুভেচ্ছা। আপনার আগামী প্রতিটি দিন হোক সুস্থতা, শান্তি ও সাফল্যে উজ্জ্বল।`
              : `আর মাত্র ${
                  personalBirthday.days_until === 1 ? '১ দিন' : '২ দিন'
                } পর আপনার শুভ জন্মদিন (${dateLabel})। বন্ধন ২০১৭ পরিবারের পক্ষ থেকে রইল অগ্রিম শুভেচ্ছা ও ভালোবাসা!`}
          </p>

          <div className="pt-3 border-t border-[#EAE2D3] dark:border-[#233452] flex flex-wrap items-center justify-between gap-2 text-xs text-[#4E5E78] dark:text-[#9BB0CD]">
            <span className="font-medium">
              With warmest wishes from Bondhon 2017 Fraternity
            </span>
            <span className="font-mono font-semibold text-[#0F1B33] dark:text-[#F0C56E]">
              {member.member_code} · {member.designation || 'Member'}
            </span>
          </div>
        </div>

        {/* Right: Framed Portrait & Monolith Date */}
        <div className="lg:col-span-4 flex items-center justify-center lg:justify-end">
          <div className="flex items-end gap-5">
            <div className="relative w-32 h-40 sm:w-36 sm:h-44 rounded-2xl overflow-hidden ring-1 ring-[#D6AC62]/70 shadow-[0_18px_38px_-14px_rgba(15,27,51,0.24)] bg-[#EFF3F9] dark:bg-[#17243C]">
              <img
                src={avatarUrl}
                alt={member.full_name}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-top"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#09101D]/75 to-transparent"
              />
              <div className="absolute bottom-2.5 right-2.5 w-7 h-7 rounded-lg bg-[#D6AC62] text-[#0F1B33] flex items-center justify-center shadow-sm">
                <Cake className="w-4 h-4" />
              </div>
            </div>

            <div className="pb-1 pl-4 border-l border-[#E6DAC2] dark:border-[#233452] space-y-1">
              <span className="text-[11px] font-mono font-bold tracking-widest text-[#9A6B16] dark:text-[#F0C56E] block">
                {shortMonth}
              </span>
              <span className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums text-[#0F1B33] dark:text-white leading-none block">
                {dayDigits}
              </span>
              <span className="text-[11px] font-mono text-[#1D4ED8] dark:text-[#38BDF8] font-semibold block pt-0.5">
                {isToday ? 'Today' : `${personalBirthday.days_until}d Left`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
};
