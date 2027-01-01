import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
} from 'recharts';
import { useClubData } from '../../hooks/useClubData';
import { useAuth } from '../../hooks/useAuth';
import { BLOOD_GROUPS } from '../../utils/birthdayUtils';
import { formatFacebookHandle, getSafeFacebookHref } from '../../utils/socialUtils';
import { PageTransition, AnimatedNumber } from '../../components/ui/MotionPrimitives';
import { SpotCard, ChartFrame } from '../../components/admin/analytics/AnalyticsPrimitives';
import {
  Search,
  Users,
  ArrowUpDown,
  Shield,
  Crown,
  CheckCircle2,
  Droplets,
  ArrowUpRight,
  Facebook,
  Lock,
  ArrowRight,
  UserCheck,
} from 'lucide-react';

const CHART_COLORS = ['#5B8DEF', '#3DD6C6', '#9B8CFF', '#D6AC62', '#3FB984', '#E5A84B', '#F06A6A', '#6FA8FF'];

export const PublicMembers: React.FC = () => {
  const { publicMembers } = useClubData();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'executive' | 'general'>('all');
  const [bloodFilter, setBloodFilter] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'code-asc' | 'alpha-asc' | 'alpha-desc'>('code-asc');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [hiddenBloodGroups, setHiddenBloodGroups] = useState<Record<string, boolean>>({});

  const filteredMembers = useMemo(() => {
    return publicMembers
      .filter((m) => {
        const isExec = m.designation && !m.designation.toLowerCase().startsWith('member');
        if (categoryFilter === 'executive' && !isExec) return false;
        if (categoryFilter === 'general' && isExec) return false;

        if (bloodFilter !== 'all' && (m.blood_group || '') !== bloodFilter) {
          return false;
        }

        const query = searchQuery.toLowerCase().trim();
        if (!query) return true;
        return (
          m.full_name.toLowerCase().includes(query) ||
          m.member_code.toLowerCase().includes(query) ||
          (m.designation && m.designation.toLowerCase().includes(query)) ||
          (m.blood_group && m.blood_group.toLowerCase().includes(query))
        );
      })
      .sort((a, b) => {
        if (sortOrder === 'alpha-asc') {
          return a.full_name.localeCompare(b.full_name);
        } else if (sortOrder === 'alpha-desc') {
          return b.full_name.localeCompare(a.full_name);
        } else {
          return a.member_code.localeCompare(b.member_code);
        }
      });
  }, [publicMembers, searchQuery, categoryFilter, bloodFilter, sortOrder]);

  const execCount = useMemo(() => {
    return publicMembers.filter((m) => m.designation && !m.designation.toLowerCase().startsWith('member')).length;
  }, [publicMembers]);

  const generalCount = publicMembers.length - execCount;

  const bloodCountData = useMemo(() => {
    const map = new Map<string, number>();
    publicMembers.forEach((m) => {
      const key = m.blood_group?.trim() || 'Unlisted';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, value], i) => ({
        name,
        value,
        color: name === 'Unlisted' ? '#64748B' : CHART_COLORS[i % CHART_COLORS.length],
      }))
      .sort((a, b) => b.value - a.value);
  }, [publicMembers]);

  const visibleBloodData = useMemo(
    () => bloodCountData.filter((d) => !hiddenBloodGroups[d.name]),
    [bloodCountData, hiddenBloodGroups]
  );

  const toggleBloodSeries = (name: string) => {
    setHiddenBloodGroups((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const bloodListedCount = useMemo(
    () => publicMembers.filter((m) => Boolean(m.blood_group?.trim())).length,
    [publicMembers]
  );

  const markImgFailed = (id: string) => {
    setFailedImages((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  if (authLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="h-32 rounded-2xl bg-[#171A21] border border-[#2A2F3A] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-2xl bg-[#171A21] border border-[#2A2F3A] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <PageTransition className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <SpotCard className="rounded-3xl p-8 sm:p-10 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#5B8DEF]/15 border border-[#5B8DEF]/30 text-[#5B8DEF] flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <span className="text-xs font-mono font-semibold text-[#D6AC62] block">
              সদস্য গোপনীয়তা নীতিমালা · Member Access Only
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#EDEFF3] tracking-tight text-balance">
              সদস্য ডিরেক্টরি দেখতে লগইন করুন
            </h1>
            <p className="text-sm text-[#9AA4B2] max-w-lg mx-auto leading-relaxed">
              সকল সদস্যের তথ্য, রক্তের গ্রুপ ও ফেসবুক প্রোফাইলের পূর্ণাঙ্গ ডিরেক্টরি শুধুমাত্র নিবন্ধিত Bondhon 2017 সদস্যদের জন্য উন্মুক্ত।
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/login"
              className="min-h-[44px] px-6 py-3 rounded-xl bg-[#5B8DEF] hover:bg-[#4A7DE0] text-white font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <Lock className="w-4 h-4" />
              <span>সদস্য লগইন করুন</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/"
              className="min-h-[44px] px-5 py-3 rounded-xl bg-[#1F232C] border border-[#2A2F3A] text-[#EDEFF3] hover:border-[#5B8DEF]/45 font-semibold text-sm inline-flex items-center whitespace-nowrap transition-colors"
            >
              স্বাগতম পাতায় ফিরুন
            </Link>
          </div>
        </SpotCard>
      </PageTransition>
    );
  }

  return (
    <PageTransition className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      {/* Header & Stats */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-5 border-b border-[#2A2F3A]">
        <div className="space-y-1.5">
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#D6AC62] block">
            বন্ধুত্ব সমবায় সমিতি · এস.এস.সি ব্যাচ ২০১৭
          </span>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#EDEFF3] flex flex-wrap items-baseline gap-3">
            <span>সদস্য ডিরেক্টরি</span>
            <span className="text-sm sm:text-base font-mono font-medium text-[#9AA4B2]">
              ({publicMembers.length} Active Members)
            </span>
          </h1>
          <p className="text-sm text-[#9AA4B2] max-w-2xl leading-relaxed">
            চরচান্দা খাসমহল বাজার ভিত্তিক বন্ধুত্ব সমবায় সমিতির সকল আজীবন সম্মানিত সদস্য ও নির্বাচিত কার্যনির্বাহী পরিষদের পূর্ণাঙ্গ তালিকা। যেকোনো সদস্য কার্ডে ক্লিক করে তার অফিসিয়াল প্রোফাইল দেখুন।
          </p>
        </div>

        <SpotCard className="flex items-center gap-3 px-4 py-3.5 rounded-2xl text-xs shrink-0 self-start lg:self-auto">
          <div className="w-9 h-9 rounded-xl bg-[#D6AC62]/15 border border-[#D6AC62]/30 flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4 text-[#D6AC62]" />
          </div>
          <div>
            <div className="font-semibold text-[#EDEFF3]">অফিশিয়াল সদস্য ডিরেক্টরি</div>
            <div className="text-xs text-[#9AA4B2]">
              শুধুমাত্র অনুমোদিত পাবলিক তথ্য প্রদর্শিত
            </div>
          </div>
        </SpotCard>
      </div>

      {/* Overview Metrics + Blood Group Distribution Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          <SpotCard className="rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#9AA4B2]">Total Members</span>
              <Users className="w-4 h-4 text-[#5B8DEF]" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-bold font-mono text-[#EDEFF3] tabular-nums">
                <AnimatedNumber value={publicMembers.length} />
              </div>
              <span className="text-xs text-[#3FB984]">Active registry</span>
            </div>
          </SpotCard>

          <SpotCard className="rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#9AA4B2]">Executive Committee</span>
              <Crown className="w-4 h-4 text-[#D6AC62]" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-bold font-mono text-[#D6AC62] tabular-nums">
                <AnimatedNumber value={execCount} />
              </div>
              <span className="text-xs text-[#9AA4B2]">Elected leaders</span>
            </div>
          </SpotCard>

          <SpotCard className="col-span-2 sm:col-span-1 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#9AA4B2]">Blood Groups</span>
              <Droplets className="w-4 h-4 text-[#F06A6A]" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-bold font-mono text-[#3DD6C6] tabular-nums">
                <AnimatedNumber value={bloodListedCount} />
              </div>
              <span className="text-xs text-[#9AA4B2]">
                of {publicMembers.length} listed
              </span>
            </div>
          </SpotCard>
        </div>

        <div className="lg:col-span-5">
          <ChartFrame
            title="Blood Group Mix"
            subtitle="Click a legend item to toggle groups"
            legend={bloodCountData.map((d) => ({
              key: d.name,
              label: `${d.name} (${d.value})`,
              color: d.color,
            }))}
            hiddenSeries={hiddenBloodGroups}
            onToggleSeries={toggleBloodSeries}
            empty={bloodCountData.length === 0}
          >
            {(isFullscreen) => (
              <div style={{ height: isFullscreen ? 420 : 190 }} className="w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={visibleBloodData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={isFullscreen ? 92 : 44}
                      outerRadius={isFullscreen ? 140 : 70}
                      paddingAngle={3}
                      stroke="#171A21"
                      strokeWidth={2}
                    >
                      {visibleBloodData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(val, name) => [`${val} members`, name]}
                      contentStyle={{
                        backgroundColor: '#121419',
                        border: '1px solid #2A2F3A',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#EDEFF3',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartFrame>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <SpotCard className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 p-3.5 rounded-2xl">
        {/* Category Segmented Controls */}
        <div className="flex items-center gap-1 p-1 bg-[#0E1014] border border-[#2A2F3A] rounded-xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              categoryFilter === 'all'
                ? 'bg-[#1F232C] text-[#EDEFF3] border border-[#2A2F3A]'
                : 'text-[#9AA4B2] hover:text-[#EDEFF3]'
            }`}
          >
            সকল সদস্য ({publicMembers.length})
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('executive')}
            className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
              categoryFilter === 'executive'
                ? 'bg-[#D6AC62]/15 text-[#D6AC62] border border-[#D6AC62]/35'
                : 'text-[#9AA4B2] hover:text-[#EDEFF3]'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            <span>নির্বাহী কমিটি ({execCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('general')}
            className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              categoryFilter === 'general'
                ? 'bg-[#1F232C] text-[#EDEFF3] border border-[#2A2F3A]'
                : 'text-[#9AA4B2] hover:text-[#EDEFF3]'
            }`}
          >
            সাধারণ সদস্য ({generalCount})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1 sm:w-60">
            <Search className="w-4 h-4 text-[#9AA4B2] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="সদস্যের নাম বা কোড খুঁজুন..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[44px] pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#0E1014] border border-[#2A2F3A] rounded-xl focus:outline-hidden focus:border-[#5B8DEF] text-[#EDEFF3] placeholder-[#9AA4B2]"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 min-h-[44px] bg-[#0E1014] border border-[#2A2F3A] rounded-xl">
              <Droplets className="w-3.5 h-3.5 text-[#F06A6A] shrink-0" />
              <select
                value={bloodFilter}
                onChange={(e) => setBloodFilter(e.target.value)}
                aria-label="Filter by blood group"
                className="text-xs font-mono bg-transparent text-[#EDEFF3] focus:outline-hidden cursor-pointer py-2"
              >
                <option value="all">All Blood</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 flex-1 sm:flex-initial min-w-[160px] px-3 min-h-[44px] bg-[#0E1014] border border-[#2A2F3A] rounded-xl">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#9AA4B2] shrink-0" />
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as 'code-asc' | 'alpha-asc' | 'alpha-desc')}
                aria-label="Sort members"
                className="w-full sm:w-auto text-xs bg-transparent text-[#EDEFF3] focus:outline-hidden cursor-pointer py-2"
              >
                <option value="code-asc">সিরিয়াল কোড (BND-001)</option>
                <option value="alpha-asc">নাম (A → Z)</option>
                <option value="alpha-desc">নাম (Z → A)</option>
              </select>
            </div>
          </div>
        </div>
      </SpotCard>

      {/* Members Grid */}
      {filteredMembers.length === 0 ? (
        <SpotCard className="py-16 px-4 text-center rounded-3xl border-dashed">
          <Users className="w-12 h-12 mx-auto text-[#9AA4B2]/50 mb-3" />
          <p className="font-semibold text-[#EDEFF3] text-base">
            কোনো সদস্য খুঁজে পাওয়া যায়নি
          </p>
          <p className="text-xs text-[#9AA4B2] mt-1">
            অনুগ্রহ করে সঠিক নাম, কোড বা রক্তের গ্রুপ দিয়ে পুনরায় চেষ্টা করুন।
          </p>
        </SpotCard>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredMembers.map((member, idx) => {
            const isExecutive =
              member.designation && !member.designation.toLowerCase().startsWith('member');
            const profilePath = `/members/${encodeURIComponent(member.member_code)}`;
            const imgFailed = Boolean(failedImages[member.id]);
            const fbHref = getSafeFacebookHref(member.facebook_url);
            const initials =
              member.full_name
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase() || '')
                .join('') || 'BM';

            return (
              <motion.div
                key={member.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: Math.min(idx * 0.02, 0.24) }}
              >
                <SpotCard
                  className={`group rounded-2xl p-5 min-h-[296px] flex flex-col items-center justify-between text-center h-full ${
                    isExecutive ? 'ring-1 ring-[#D6AC62]/45' : ''
                  }`}
                >
                  <div className="w-full flex flex-col items-center">
                    {/* Avatar Portrait */}
                    <Link to={profilePath} className="relative mb-3.5 mt-1 block">
                      <div
                        className={`w-24 h-24 rounded-full overflow-hidden bg-[#1F232C] transition-transform duration-300 group-hover:scale-105 flex items-center justify-center ${
                          isExecutive
                            ? 'ring-3 ring-[#D6AC62]'
                            : 'ring-2 ring-[#5B8DEF]/45'
                        }`}
                      >
                        {member.profile_image_url && !imgFailed ? (
                          <img
                            src={member.profile_image_url}
                            alt={member.full_name}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            className="w-full h-full object-cover object-top"
                            onError={() => markImgFailed(member.id)}
                          />
                        ) : (
                          <span className="text-xl font-bold text-[#EDEFF3]">
                            {initials}
                          </span>
                        )}
                      </div>
                    </Link>

                    {/* Serial & Blood Group */}
                    <div className="text-xs font-mono font-semibold text-[#9AA4B2] flex items-center justify-center gap-2">
                      <span className="text-[#EDEFF3]">{member.member_code}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`inline-flex items-center gap-1 ${
                          member.blood_group ? 'text-[#F06A6A]' : 'text-[#9AA4B2]'
                        }`}
                      >
                        <Droplets className="w-3.5 h-3.5 shrink-0" />
                        <span>{member.blood_group || '—'}</span>
                      </span>
                    </div>

                    {/* Name */}
                    <Link to={profilePath} className="mt-1.5 block max-w-full">
                      <h3 className="font-bold text-[#EDEFF3] text-base leading-snug line-clamp-1 group-hover:text-[#5B8DEF] transition-colors">
                        {member.full_name}
                      </h3>
                    </Link>

                    {/* Role / Designation */}
                    <p
                      className={`mt-1 text-xs font-semibold flex items-center justify-center gap-1 ${
                        isExecutive ? 'text-[#D6AC62]' : 'text-[#5B8DEF]'
                      }`}
                    >
                      {isExecutive && <Crown className="w-3.5 h-3.5 shrink-0" />}
                      <span className="line-clamp-1">{member.designation || 'Member (সদস্য)'}</span>
                    </p>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="mt-4 pt-3 border-t border-[#2A2F3A] w-full flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      {fbHref ? (
                        <a
                          href={fbHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#5B8DEF] hover:underline font-medium truncate"
                        >
                          <Facebook className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate max-w-[110px]">{formatFacebookHandle(fbHref)}</span>
                        </a>
                      ) : (
                        <span className="flex items-center gap-1 text-[#3FB984] font-medium shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>সক্রিয়</span>
                        </span>
                      )}

                      <span className="text-xs font-mono text-[#9AA4B2] shrink-0">
                        SSC 2017
                      </span>
                    </div>

                    <Link
                      to={profilePath}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1F232C] hover:bg-[#5B8DEF] border border-[#2A2F3A] hover:border-[#5B8DEF] text-xs font-semibold text-[#EDEFF3] hover:text-white transition-colors"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>View Profile</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </SpotCard>
              </motion.div>
            );
          })}
        </div>
      )}
    </PageTransition>
  );
};
