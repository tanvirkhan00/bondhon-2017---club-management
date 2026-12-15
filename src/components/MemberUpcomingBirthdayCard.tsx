import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { useClubData } from '../hooks/useClubData';
import { INITIAL_MEMBERS } from '../lib/mockData';
import {
  buildWhatsAppBirthdayWishUrl,
  formatBirthdayMonthDay,
} from '../utils/birthdayUtils';
import crestImage from '../assets/images/bondhon_club_crest_1793703027252.jpg';
import { Cake, MessageCircle, ArrowUpRight } from 'lucide-react';

const FALLBACK_AVATAR_BY_CODE = new Map(
  INITIAL_MEMBERS.filter((m) => m.profile_image_url).map((m) => [
    m.member_code.toUpperCase(),
    m.profile_image_url as string,
  ])
);

const FALLBACK_PHONE_BY_CODE = new Map(
  INITIAL_MEMBERS.filter((m) => m.phone).map((m) => [
    m.member_code.toUpperCase(),
    m.phone as string,
  ])
);

export const MemberUpcomingBirthdayCard: React.FC = () => {
  const {
    upcomingBirthdayHighlights,
    myMemberRecord,
    memberDirectory,
    members,
  } = useClubData();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Show peer active members celebrating within 2 days prior through birthday (0 <= days_until <= 2)
  const peerCelebrations = useMemo(() => {
    return upcomingBirthdayHighlights.filter((b) => {
      if (b.days_until < 0 || b.days_until > 2) return false;
      if (myMemberRecord && b.id === myMemberRecord.id) return false;
      return true;
    });
  }, [upcomingBirthdayHighlights, myMemberRecord]);

  const phoneLookup = useMemo(() => {
    const byId = new Map<string, string>();
    const byCode = new Map<string, string>();

    const register = (id?: string, code?: string, phone?: string | null) => {
      const clean = (phone || '').trim();
      if (!clean) return;
      if (id && !byId.has(id)) byId.set(id, clean);
      if (code && !byCode.has(code.toUpperCase())) byCode.set(code.toUpperCase(), clean);
    };

    members.forEach((m) => register(m.id, m.member_code, m.phone));
    memberDirectory.forEach((d) => register(d.id, d.member_code, d.phone));
    INITIAL_MEMBERS.forEach((m) => register(m.id, m.member_code, m.phone));

    return { byId, byCode };
  }, [members, memberDirectory]);

  if (peerCelebrations.length === 0) {
    return null;
  }

  const hasToday = peerCelebrations.some((c) => c.days_until === 0);

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      aria-label="Upcoming Club Member Birthdays"
      className="surface-card rounded-3xl overflow-hidden"
    >
      {/* Top Celebration Accent */}
      <div className="h-[3px] w-full bg-gradient-to-r from-[#1D4ED8] via-[#38BDF8] to-[#D6AC62]" />

      {/* Clean Header */}
      <div className="px-6 py-5 bg-gradient-to-r from-[#FFFDF7] via-white to-white dark:from-[#15233D] dark:via-[#111B2E] dark:to-[#111B2E] border-b border-[#DFE6F0] dark:border-[#233452] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#D6AC62]/15 text-[#9A6B16] dark:text-[#F0C56E] flex items-center justify-center shrink-0">
            <Cake className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F1B33] dark:text-white truncate">
              {hasToday ? 'Today & Upcoming Member Birthdays' : 'Upcoming Member Birthdays'}
            </h3>
            <p className="text-xs text-[#4E5E78] dark:text-[#9BB0CD]">
              Wish your Bondhon 2017 friends directly on WhatsApp
            </p>
          </div>
        </div>

        <span className="text-xs font-mono font-semibold text-[#4E5E78] dark:text-[#9BB0CD] tabular-nums whitespace-nowrap">
          Next 48 Hours · BST
        </span>
      </div>

      {/* Zero-nested-box hairline-divided celebrant list/grid */}
      <div
        className={`divide-y divide-[#DFE6F0] dark:divide-[#233452] ${
          peerCelebrations.length > 1 ? 'grid grid-cols-1 xl:grid-cols-2 xl:divide-y-0 xl:gap-px xl:bg-[#DFE6F0] xl:dark:bg-[#233452]' : ''
        }`}
      >
        {peerCelebrations.map((person) => {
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

          const resolvedPhone =
            phoneLookup.byId.get(person.id) ||
            phoneLookup.byCode.get((person.member_code || '').toUpperCase()) ||
            FALLBACK_PHONE_BY_CODE.get((person.member_code || '').toUpperCase()) ||
            null;

          const whatsappUrl = buildWhatsAppBirthdayWishUrl({
            recipientName: person.full_name,
            senderName: myMemberRecord?.full_name || null,
            daysUntil: person.days_until,
            phone: resolvedPhone,
          });

          const resolvedAvatar = !failedImages[person.id]
            ? (person.profile_image_url || '').trim() ||
              FALLBACK_AVATAR_BY_CODE.get((person.member_code || '').toUpperCase()) ||
              crestImage
            : crestImage;

          return (
            <div
              key={person.id}
              className="bg-white dark:bg-[#111B2E] p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-5 hover:bg-[#F8FAFD] dark:hover:bg-[#152138] transition-colors"
            >
              <div className="flex items-center gap-3.5 sm:gap-5 min-w-0">
                <div className="w-16 h-20 sm:w-20 sm:h-24 rounded-2xl overflow-hidden ring-1 ring-[#D6AC62]/65 bg-[#EFF3F9] dark:bg-[#17243C] shrink-0 shadow-xs">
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
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono">
                    <span
                      className={`font-bold ${
                        isToday
                          ? 'text-[#9A6B16] dark:text-[#F0C56E]'
                          : 'text-[#1D4ED8] dark:text-[#60A5FA]'
                      }`}
                    >
                      {timingLabel}
                    </span>
                    <span className="text-[#CBD5E1] dark:text-white/25" aria-hidden="true">·</span>
                    <span className="font-semibold text-[#0369A1] dark:text-[#38BDF8] tabular-nums">
                      {dateLabel}
                    </span>
                  </div>

                  <h4 className="text-base sm:text-lg font-extrabold text-[#0F1B33] dark:text-white truncate">
                    {person.full_name}
                  </h4>

                  <p className="text-xs text-[#4E5E78] dark:text-[#9BB0CD] truncate">
                    {person.member_code} · {person.designation || 'Member'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 sm:gap-3 shrink-0">
                <Link
                  to={`/members/${encodeURIComponent(person.member_code)}`}
                  className="inline-flex items-center justify-center gap-1 min-h-[40px] text-xs font-semibold text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#1D4ED8] dark:hover:text-white transition-colors whitespace-nowrap px-3 py-2 rounded-xl border border-[#DFE6F0] dark:border-[#233452] sm:border-transparent"
                >
                  <span>Profile</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold shadow-xs transition-all whitespace-nowrap shrink-0 flex-1 sm:flex-initial"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>Wish on WhatsApp</span>
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </motion.section>
  );
};
