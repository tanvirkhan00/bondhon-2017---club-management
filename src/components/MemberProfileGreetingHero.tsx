import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Member } from '../types';
import { useLiveLocalGreeting } from '../hooks/useLocalTimeZone';
import { formatBDT, formatDate } from '../utils/formatters';
import { formatFacebookHandle, getSafeFacebookHref } from '../utils/socialUtils';
import { StatusBadge } from './StatusBadge';
import { Calendar, CreditCard, Mail, Phone, User, Droplets, Cake, Lock, Facebook } from 'lucide-react';

interface MemberProfileGreetingHeroProps {
  member: Member;
  monthlyContribution: number;
  showEmail?: boolean;
  showPrivateDob?: boolean;
}

export const MemberProfileGreetingHero: React.FC<MemberProfileGreetingHeroProps> = ({
  member,
  monthlyContribution,
  showEmail = false,
  showPrivateDob = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const greetingInfo = useLiveLocalGreeting();

  // Reset image error state if navigated to a different member
  useEffect(() => {
    setImgFailed(false);
  }, [member.id, member.profile_image_url]);

  const avatarUrl = !imgFailed ? member.profile_image_url : null;
  const initials =
    member.full_name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'M';

  return (
    <section className="rounded-2xl bg-[#171A21] border border-[#2A2F3A] overflow-hidden relative">
      {/* Subtle Top Accent Ribbon */}
      <div className="h-1.5 bg-gradient-to-r from-[#121419] via-[#5B8DEF] to-[#D6AC62]" />

      {/* Subtle Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-[#3DD6C6]/6 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-[#D6AC62]/6 blur-3xl"
      />

      <div className="relative p-4 sm:p-8 flex flex-col md:flex-row items-center md:items-start gap-5 sm:gap-6 text-center md:text-left">
        {/* Member Profile Image */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="w-24 h-24 rounded-full bg-[#1F232C] ring-3 ring-[#D6AC62]/75 flex items-center justify-center text-[#5B8DEF] font-extrabold text-3xl shrink-0 overflow-hidden shadow-sm"
        >
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={member.full_name}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <span>{initials}</span>
          )}
        </motion.div>

        {/* Greeting & Member Metadata */}
        <div className="flex-1 space-y-2.5 min-w-0 max-w-full">
          {/* Dynamic Time Greeting Kicker */}
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-2.5 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#3DD6C6]">
              <span role="img" aria-hidden="true">
                {greetingInfo.celestialEmoji}
              </span>
              <span>
                {greetingInfo.periodLabel} · {greetingInfo.zoneCity} Time ({greetingInfo.shortZone})
              </span>
            </span>
            <span className="text-[#2A2F3A]" aria-hidden="true">
              |
            </span>
            <span className="font-mono font-bold text-[#D6AC62]">
              {member.member_code}
            </span>
            <span className="text-[#9AA4B2]" aria-hidden="true">
              ·
            </span>
            <span className="font-semibold text-[#5B8DEF]">
              {member.designation || 'Member'}
            </span>
            <StatusBadge status={member.status} size="sm" />
          </div>

          {/* Personalized Greeting Headline for Viewed Member */}
          <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-[#EDEFF3] leading-tight break-words">
            {greetingInfo.greeting},{' '}
            <span className="text-[#5B8DEF]">{member.full_name}!</span>
          </h1>

          {/* Contact & Membership Details */}
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-5 gap-y-2 text-xs text-[#9AA4B2] pt-1">
            {member.father_name && (
              <span className="flex items-center gap-1.5 text-[#EDEFF3]/85">
                <User className="w-3.5 h-3.5 text-[#5B8DEF]" />
                <span>{member.father_name}</span>
              </span>
            )}
            <span className="flex items-center gap-1.5 font-mono text-[#EDEFF3] tabular-nums">
              <Phone className="w-3.5 h-3.5 text-[#5B8DEF]" />
              <span>{member.phone || '—'}</span>
            </span>
            {showEmail && member.email && (
              <span className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#5B8DEF]" />
                <span className="truncate max-w-[220px]">{member.email}</span>
              </span>
            )}
            {member.blood_group && (
              <span className="flex items-center gap-1.5 font-mono font-bold text-[#F06A6A]">
                <Droplets className="w-3.5 h-3.5" />
                <span>Blood: {member.blood_group}</span>
              </span>
            )}
            {showPrivateDob && member.date_of_birth && (
              <span
                className="flex items-center gap-1.5 font-mono text-[#EDEFF3]"
                title="Private — visible only to you & admins"
              >
                <Cake className="w-3.5 h-3.5 text-[#D6AC62]" />
                <span>DOB: {formatDate(member.date_of_birth)}</span>
                <Lock className="w-3 h-3 text-[#9AA4B2]" />
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#5B8DEF]" />
              <span>Joined {formatDate(member.join_date)}</span>
            </span>
            <span className="flex items-center gap-1.5 font-semibold text-[#3DD6C6] font-mono tabular-nums">
              <CreditCard className="w-3.5 h-3.5" />
              <span>
                {formatBDT(monthlyContribution)}/mo
                {member.shares_count > 1 ? ` (${member.shares_count} shares)` : ''}
              </span>
            </span>
            {(() => {
              const fbHref = getSafeFacebookHref(member.facebook_url);
              if (!fbHref) return null;
              return (
                <a
                  href={fbHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-[#5B8DEF] hover:underline"
                >
                  <Facebook className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate max-w-[180px]">{formatFacebookHandle(fbHref)}</span>
                </a>
              );
            })()}
          </div>
        </div>
      </div>
    </section>
  );
};
