import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useClubData } from '../../hooks/useClubData';
import { INITIAL_PUBLIC_MEMBERS } from '../../lib/mockData';
import { PublicMember } from '../../types';
import {
  formatFacebookHandle,
  getPublicMemberProfileUrl,
  getSafeFacebookHref,
} from '../../utils/socialUtils';
import { PageTransition } from '../../components/ui/MotionPrimitives';
import { SpotCard } from '../../components/admin/analytics/AnalyticsPrimitives';
import crestImage from '../../assets/images/bondhon_club_crest_1793703027252.jpg';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Droplets,
  Facebook,
  MapPin,
  Share2,
  ShieldCheck,
  Users,
} from 'lucide-react';

function normalizeCodeKey(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

export const PublicMemberProfile: React.FC = () => {
  const { memberKey } = useParams<{ memberKey: string }>();
  const { publicMembers, memberDirectory, members, isLoading } = useClubData();
  const [imgFailed, setImgFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  // Strictly extract ONLY public-safe fields (never father_name, shares/fees, DOB, phone, email, or balance)
  const member = useMemo<PublicMember | null>(() => {
    const rawKey = decodeURIComponent(memberKey || '').trim().toLowerCase();
    const compactKey = normalizeCodeKey(rawKey);
    if (!rawKey) return null;

    const matchIn = (
      list: Array<{
        id: string;
        member_code: string;
        full_name: string;
        profile_image_url?: string | null;
        designation?: string | null;
        blood_group?: string | null;
        facebook_url?: string | null;
        status?: string;
      }>
    ): PublicMember | null => {
      const found = list.find(
        (m) =>
          m.id.toLowerCase() === rawKey ||
          m.member_code.toLowerCase() === rawKey ||
          (compactKey.length > 0 && normalizeCodeKey(m.member_code) === compactKey)
      );
      if (!found) return null;
      return {
        id: found.id,
        member_code: found.member_code,
        full_name: found.full_name,
        profile_image_url: found.profile_image_url || null,
        designation: found.designation || 'Member (সদস্য)',
        blood_group: found.blood_group || null,
        facebook_url: found.facebook_url || null,
        status: 'active',
      };
    };

    const pub = matchIn(publicMembers) || matchIn(members.filter((m) => m.status === 'active'));
    if (pub) {
      const dirMatch = memberDirectory.find(
        (d) => d.id === pub.id || d.member_code.toLowerCase() === pub.member_code.toLowerCase()
      );
      return {
        ...pub,
        blood_group: pub.blood_group || dirMatch?.blood_group || null,
        facebook_url: pub.facebook_url || dirMatch?.facebook_url || null,
      };
    }

    return matchIn(INITIAL_PUBLIC_MEMBERS);
  }, [memberKey, publicMembers, memberDirectory, members]);

  const profileUrl = useMemo(() => {
    if (!member) return '';
    return getPublicMemberProfileUrl(member.member_code);
  }, [member]);

  const handleCopyLink = async () => {
    if (!profileUrl) return;
    try {
      await navigator.clipboard.writeText(profileUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors cleanly
    }
  };

  const handleShare = async () => {
    if (!member || !profileUrl) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${member.full_name} (${member.member_code}) · Bondhon 2017`,
          text: `${member.full_name} — ${member.designation || 'Member'} · Bondhon 2017 Verified Member Profile`,
          url: profileUrl,
        });
        return;
      } catch {
        // Fallback to copy if share sheet dismissed or unsupported
      }
    }
    await handleCopyLink();
  };

  // Loading state while Supabase directory resolves
  if (!member && isLoading) {
    return (
      <PageTransition className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
        <div className="rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 border border-[#2A2F3A] bg-[#171A21] animate-pulse">
          <div className="lg:col-span-7 p-6 sm:p-10 space-y-6">
            <div className="flex flex-col sm:flex-row gap-6">
              <div className="w-36 h-44 rounded-2xl bg-[#1F232C]" />
              <div className="flex-1 space-y-3 py-2">
                <div className="h-3 w-40 rounded bg-[#1F232C]" />
                <div className="h-8 w-56 rounded bg-[#1F232C]" />
                <div className="h-4 w-36 rounded bg-[#1F232C]" />
              </div>
            </div>
            <div className="space-y-3 pt-4 border-t border-[#2A2F3A]">
              <div className="h-10 rounded bg-[#1F232C]" />
              <div className="h-10 rounded bg-[#1F232C]" />
            </div>
          </div>
          <div className="lg:col-span-5 bg-[#121419] p-8 min-h-[320px] border-t lg:border-t-0 lg:border-l border-[#2A2F3A]" />
        </div>
      </PageTransition>
    );
  }

  if (!member) {
    return (
      <PageTransition className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <SpotCard className="rounded-3xl p-8 sm:p-12 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#1F232C] border border-[#2A2F3A] text-[#5B8DEF] flex items-center justify-center">
            <Users className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-mono tracking-widest uppercase text-[#9AA4B2]">
              Bondhon 2017 · Registry Lookup
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#EDEFF3]">
              Member Profile Not Found
            </h1>
            <p className="text-sm text-[#9AA4B2] max-w-md mx-auto leading-relaxed">
              This member link or serial code does not match an active public record in the Bondhon 2017 registry.
            </p>
          </div>
          <div className="pt-2">
            <Link
              to="/members"
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#5B8DEF] hover:bg-[#4A7DE0] text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Browse Member Directory</span>
            </Link>
          </div>
        </SpotCard>
      </PageTransition>
    );
  }

  const isExecutive =
    Boolean(member.designation) &&
    !member.designation!.toLowerCase().startsWith('member');

  const fbHref = getSafeFacebookHref(member.facebook_url);

  const initials =
    member.full_name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'BM';

  return (
    <PageTransition className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 space-y-6">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#2A2F3A]">
        <Link
          to="/members"
          className="inline-flex items-center gap-2 min-h-[44px] text-xs font-semibold text-[#9AA4B2] hover:text-[#5B8DEF] transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Member Directory</span>
        </Link>

        <div className="flex items-center gap-2 text-xs text-[#9AA4B2]">
          <ShieldCheck className="w-4 h-4 text-[#D6AC62] shrink-0" />
          <span>Official Registry</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono font-semibold text-[#EDEFF3] tabular-nums">
            {member.member_code}
          </span>
        </div>
      </div>

      {/* Two-Column Public Member Dossier */}
      <article className="rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch bg-[#171A21] border border-[#2A2F3A]">
        {/* Left: Portrait & Public Metadata */}
        <div className="lg:col-span-7 p-6 sm:p-9 lg:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-7">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
              <div
                className={`relative w-36 h-44 sm:w-40 sm:h-48 rounded-2xl overflow-hidden bg-[#1F232C] shrink-0 flex items-center justify-center border ${
                  isExecutive
                    ? 'border-[#D6AC62]/70 shadow-[0_12px_30px_-14px_rgba(214,172,98,0.35)]'
                    : 'border-[#2A2F3A]'
                }`}
              >
                {member.profile_image_url && !imgFailed ? (
                  <img
                    src={member.profile_image_url}
                    alt={member.full_name}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-1 text-[#5B8DEF]">
                    <span className="text-4xl font-bold font-mono tracking-tight">
                      {initials}
                    </span>
                    <span className="text-xs font-mono uppercase tracking-widest text-[#9AA4B2]">
                      {member.member_code}
                    </span>
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2.5 pt-1">
                <p className="text-xs font-mono text-[#9AA4B2] flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span className="font-semibold text-[#5B8DEF] tabular-nums">
                    {member.member_code}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Batch SSC 2017</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#3FB984] font-semibold">
                    Verified Active
                  </span>
                </p>

                <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-tight text-[#EDEFF3] leading-tight [text-wrap:balance]">
                  {member.full_name}
                </h1>

                <p
                  className={`text-sm sm:text-base font-semibold flex items-center justify-center sm:justify-start gap-1.5 ${
                    isExecutive ? 'text-[#D6AC62]' : 'text-[#5B8DEF]'
                  }`}
                >
                  {isExecutive && <Crown className="w-4 h-4 shrink-0" />}
                  <span>{member.designation || 'Member (সদস্য)'}</span>
                </p>

                <p className="text-xs sm:text-sm text-[#9AA4B2] leading-relaxed max-w-md pt-1">
                  বন্ধুত্ব সমবায় সমিতি (Bondhon 2017)-এর নিবন্ধিত সম্মানিত সদস্য। প্রতিষ্ঠালগ্ন ০১/০৪/২০২৪ ইং হতে সক্রিয়ভাবে সংগঠনের সাথে যুক্ত।
                </p>
              </div>
            </div>

            {/* Public Metadata Definition List */}
            <dl className="divide-y divide-[#2A2F3A] border-y border-[#2A2F3A]">
              <div className="py-3.5 grid grid-cols-12 gap-2 items-center">
                <dt className="col-span-5 text-xs uppercase tracking-wider font-mono text-[#9AA4B2]">
                  Member Serial
                </dt>
                <dd className="col-span-7 min-w-0 text-sm font-mono font-bold text-[#EDEFF3] tabular-nums text-right sm:text-left break-words">
                  {member.member_code}
                </dd>
              </div>

              <div className="py-3.5 grid grid-cols-12 gap-2 items-center">
                <dt className="col-span-5 text-xs uppercase tracking-wider font-mono text-[#9AA4B2]">
                  Blood Group
                </dt>
                <dd className="col-span-7 min-w-0 text-right sm:text-left">
                  <span className="inline-flex items-center gap-1.5 text-sm font-mono font-bold text-[#F06A6A]">
                    <Droplets className="w-4 h-4 shrink-0" />
                    <span>{member.blood_group || 'Not Listed'}</span>
                  </span>
                </dd>
              </div>

              <div className="py-3.5 grid grid-cols-12 gap-2 items-center">
                <dt className="col-span-5 text-xs uppercase tracking-wider font-mono text-[#9AA4B2]">
                  Committee Wing
                </dt>
                <dd className="col-span-7 min-w-0 text-sm font-semibold text-[#EDEFF3] text-right sm:text-left break-words">
                  {isExecutive ? 'Executive Committee (নির্বাহী পরিষদ)' : 'General Member (সাধারণ সদস্য)'}
                </dd>
              </div>

              <div className="py-3.5 grid grid-cols-12 gap-2 items-center">
                <dt className="col-span-5 text-xs uppercase tracking-wider font-mono text-[#9AA4B2]">
                  Chapter Location
                </dt>
                <dd className="col-span-7 min-w-0 text-sm font-medium text-[#EDEFF3] inline-flex items-center justify-end sm:justify-start gap-1.5 text-right sm:text-left break-words">
                  <MapPin className="w-3.5 h-3.5 text-[#D6AC62] shrink-0 hidden sm:inline" />
                  <span>Char Chanda Khasmahal Bazar, Shariatpur</span>
                </dd>
              </div>

              {fbHref && (
                <div className="py-3.5 grid grid-cols-12 gap-2 items-center">
                  <dt className="col-span-5 text-xs uppercase tracking-wider font-mono text-[#9AA4B2]">
                    Facebook Profile
                  </dt>
                  <dd className="col-span-7 min-w-0 text-right sm:text-left">
                    <a
                      href={fbHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 max-w-full text-sm font-semibold text-[#5B8DEF] hover:underline"
                    >
                      <Facebook className="w-4 h-4 shrink-0" />
                      <span className="truncate">{formatFacebookHandle(fbHref)}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Action Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl bg-[#1F232C] border border-[#2A2F3A] text-[#EDEFF3] hover:border-[#5B8DEF]/60 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-[#3FB984]" />
                    <span>Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#5B8DEF]" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl bg-[#1F232C] border border-[#2A2F3A] text-[#EDEFF3] hover:border-[#5B8DEF]/60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Share2 className="w-4 h-4 text-[#3DD6C6]" />
                <span>Share Profile</span>
              </button>

              {fbHref && (
                <a
                  href={fbHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl bg-[#5B8DEF]/12 border border-[#5B8DEF]/35 text-[#5B8DEF] hover:bg-[#5B8DEF]/20 transition-colors whitespace-nowrap"
                >
                  <Facebook className="w-4 h-4 shrink-0" />
                  <span>Facebook</span>
                </a>
              )}
            </div>

            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-5 py-2 text-xs font-semibold rounded-xl bg-[#5B8DEF] hover:bg-[#4A7DE0] text-white transition-colors whitespace-nowrap"
            >
              <span>Member Portal</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Right: Clean Digital Membership Credential Plate (No QR Code) */}
        <aside className="lg:col-span-5 bg-[#121419] text-[#EDEFF3] p-6 sm:p-9 flex flex-col justify-between gap-7 border-t lg:border-t-0 lg:border-l border-[#2A2F3A]">
          <div className="flex items-center gap-3 pb-5 border-b border-[#2A2F3A]">
            <img
              src={crestImage}
              alt="Bondhon 2017 Crest"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover ring-2 ring-[#D6AC62]/70 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#D6AC62] font-bold">
                Bondhon 2017
              </p>
              <p className="text-sm font-bold text-[#EDEFF3] truncate">
                বন্ধুত্ব সমবায় সমিতি
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center text-center space-y-4 py-4">
            <div className="w-20 h-20 rounded-full bg-[#171A21] border border-[#D6AC62]/50 flex items-center justify-center shadow-[0_12px_30px_-10px_rgba(214,172,98,0.28)]">
              <CheckCircle2 className="w-10 h-10 text-[#3FB984]" />
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-mono uppercase tracking-wider text-[#3FB984] font-semibold">
                Verified Club Credential
              </p>
              <p className="text-xl font-mono font-bold text-[#D6AC62] tracking-wide tabular-nums">
                {member.member_code}
              </p>
              <p className="text-xs text-[#9AA4B2] max-w-[28ch] mx-auto leading-relaxed">
                Official public record confirming {member.full_name} as an active member of Bondhon 2017.
              </p>
            </div>

            <div className="w-full max-w-xs rounded-2xl bg-[#171A21] border border-[#2A2F3A] p-4 space-y-2 text-left text-xs font-mono">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#9AA4B2]">Status</span>
                <span className="text-[#3FB984] font-semibold">Active</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#9AA4B2]">Batch</span>
                <span className="text-[#EDEFF3]">SSC 2017</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#9AA4B2]">Founded</span>
                <span className="text-[#EDEFF3]">01 Apr 2024</span>
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-[#2A2F3A]">
            <p className="text-xs text-center text-[#9AA4B2] leading-relaxed">
              Private member fields (DOB, father&apos;s name, contact &amp; shares) remain protected.
            </p>
          </div>
        </aside>
      </article>
    </PageTransition>
  );
};
