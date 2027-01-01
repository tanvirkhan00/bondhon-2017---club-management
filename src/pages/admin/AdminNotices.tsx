import React, { useMemo, useState } from 'react';
import { useClubData } from '../../hooks/useClubData';
import { useAuth } from '../../hooks/useAuth';
import { AnnouncementCategory } from '../../types';
import { FISCAL_YEARS, formatDate, getMonthName, MONTH_NAMES } from '../../utils/formatters';
import { parseLocalDate } from '../../utils/fineCalculator';
import { ClubGroupNoticeStudio } from '../../components/ClubGroupNoticeStudio';
import { NoticePosterStudio } from '../../components/NoticePosterStudio';
import { SendDueReminderModal } from '../../components/SendDueReminderModal';
import { NoticesAnalyticsCharts } from '../../components/AdminPageCharts';
import { KpiSparkCard } from '../../components/admin/analytics/DashboardAnalyticsWidgets';
import { SpotCard } from '../../components/admin/analytics/AnalyticsPrimitives';
import { useAdminRealtime } from '../../contexts/AdminRealtimeContext';
import { Modal } from '../../components/ui/Modal';
import { PageTransition } from '../../components/ui/MotionPrimitives';
import {
  BellRing,
  Calendar,
  Clock,
  Megaphone,
  MessageSquareShare,
  PlusCircle,
  Send,
  Trash2,
} from 'lucide-react';

export const AdminNotices: React.FC = () => {
  const { canEditAdmin } = useAuth();
  const { pulsedKeys } = useAdminRealtime();
  const {
    members,
    monthlyDues,
    selectedMonth,
    setSelectedMonth,
    selectedYear,
    setSelectedYear,
    announcements,
    publishAnnouncement,
    deleteAnnouncement,
  } = useClubData();

  const [dueReminderModalOpen, setDueReminderModalOpen] = useState(false);
  const [announcementModalOpen, setAnnouncementModalOpen] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annCategory, setAnnCategory] = useState<AnnouncementCategory>('general');
  const [annSaving, setAnnSaving] = useState(false);
  const [annFeedback, setAnnFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [deletingAnnId, setDeletingAnnId] = useState<string | null>(null);
  const [studioTab, setStudioTab] = useState<'poster' | 'dues'>('poster');

  const { settledCount, unpaidCount } = useMemo(() => {
    const selectedKey = selectedYear * 100 + selectedMonth;
    const paidSet = new Set<string>();
    monthlyDues.forEach((d) => {
      if (d.month === selectedMonth && d.year === selectedYear && d.status === 'paid') {
        paidSet.add(d.member_id);
      }
    });
    let settled = 0;
    let unpaid = 0;
    members
      .filter((m) => m.status === 'active')
      .forEach((m) => {
        const jDate = parseLocalDate(m.join_date || '2024-04-01');
        const joinKey = jDate.getFullYear() * 100 + (jDate.getMonth() + 1);
        if (joinKey > selectedKey && !paidSet.has(m.id)) return;
        if (paidSet.has(m.id)) settled += 1;
        else unpaid += 1;
      });
    return { settledCount: settled, unpaidCount: unpaid };
  }, [members, monthlyDues, selectedMonth, selectedYear]);

  const noticeMetrics = useMemo(() => {
    const urgentCount = announcements.filter((a) => a.category === 'urgent').length;
    const financeCount = announcements.filter((a) => a.category === 'finance').length;
    const byMonth = new Map<string, number>();
    announcements.forEach((a) => {
      const k = String(a.created_at || '').slice(0, 7);
      if (k) byMonth.set(k, (byMonth.get(k) || 0) + 1);
    });
    const spark = Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([, v]) => v);
    const totalSpark = spark.length > 0 ? spark : [0];
    return {
      urgentCount,
      financeCount,
      totalSpark,
      settledSpark: [settledCount],
      unpaidSpark: [unpaidCount],
    };
  }, [announcements, settledCount, unpaidCount]);

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (annSaving) return;
    setAnnSaving(true);
    setAnnFeedback(null);

    const res = await publishAnnouncement({
      title: annTitle,
      body: annBody,
      category: annCategory,
    });

    setAnnSaving(false);
    if (res.success) {
      setAnnTitle('');
      setAnnBody('');
      setAnnCategory('general');
      setAnnFeedback({ type: 'success', text: 'Announcement published & sent to all members.' });
      setTimeout(() => {
        setAnnouncementModalOpen(false);
        setAnnFeedback(null);
      }, 900);
    } else {
      setAnnFeedback({ type: 'error', text: res.error || 'Failed to publish announcement.' });
    }
  };

  return (
    <PageTransition className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#233452]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F3F6FC] flex items-center gap-2.5">
            <MessageSquareShare className="w-6 h-6 text-[#38BDF8]" />
            <span>Notices &amp; Group Communications</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#9BB0CD] mt-0.5">
            Messenger &amp; WhatsApp group dues reminders, post-12th arrears notes, and official announcements for{' '}
            <span className="text-slate-200 font-medium">
              {getMonthName(selectedMonth)} {selectedYear}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center bg-[#111B2E] border border-[#233452] rounded-xl divide-x divide-[#233452] overflow-hidden">
            <label className="flex items-center gap-1.5 pl-3 pr-2 py-2 cursor-pointer">
              <Calendar className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" />
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                aria-label="Billing Month"
                className="text-xs font-semibold text-[#F3F6FC] bg-transparent focus:outline-hidden cursor-pointer pr-1"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={idx + 1} value={idx + 1} className="bg-[#111B2E] text-[#F3F6FC]">
                    {name}
                  </option>
                ))}
              </select>
            </label>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              aria-label="Billing Year"
              className="px-3 py-2 text-xs font-semibold font-mono tabular-nums text-[#F3F6FC] bg-transparent focus:outline-hidden cursor-pointer"
            >
              {FISCAL_YEARS.map((yr) => (
                <option key={yr} value={yr} className="bg-[#111B2E] text-[#F3F6FC]">
                  {yr}
                </option>
              ))}
            </select>
          </div>

          {canEditAdmin && (
            <>
              <button
                type="button"
                onClick={() => setDueReminderModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#F0C56E] bg-[#17243C] hover:bg-[#1E314A] border border-[#D6AC62]/35 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>Individual Member Notice</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAnnFeedback(null);
                  setAnnouncementModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>New Announcement</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Hero Charts: Category Donut & Notice Publishing Timeline */}
      <NoticesAnalyticsCharts
        announcements={announcements}
        settledCount={settledCount}
        unpaidCount={unpaidCount}
        pulseStamp={pulsedKeys.notices}
      />

      {/* Animated KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiSparkCard
          label="Published Notices"
          value={announcements.length}
          formatter={(v) => String(Math.round(v))}
          sublabel="Portal & group announcements"
          sparkData={noticeMetrics.totalSpark}
          sparkColor="#5B8DEF"
          delay={0.02}
          pulseStamp={pulsedKeys.notices}
        />
        <KpiSparkCard
          label="Finance & Urgent"
          value={noticeMetrics.urgentCount + noticeMetrics.financeCount}
          formatter={(v) => String(Math.round(v))}
          sublabel={`${noticeMetrics.urgentCount} urgent · ${noticeMetrics.financeCount} finance`}
          sparkData={noticeMetrics.totalSpark}
          sparkColor="#D6AC62"
          delay={0.05}
          pulseStamp={pulsedKeys.notices}
        />
        <KpiSparkCard
          label="Settled Members"
          value={settledCount}
          formatter={(v) => String(Math.round(v))}
          sublabel={`Cleared for ${getMonthName(selectedMonth)} ${selectedYear}`}
          sparkData={noticeMetrics.settledSpark}
          sparkColor="#3FB984"
          delay={0.08}
          pulseStamp={pulsedKeys.collected}
        />
        <KpiSparkCard
          label="Reminder Targets"
          value={unpaidCount}
          formatter={(v) => String(Math.round(v))}
          sublabel="Unpaid active members"
          sparkData={noticeMetrics.unpaidSpark}
          sparkColor="#F06A6A"
          positiveIsGood={false}
          delay={0.11}
          pulseStamp={pulsedKeys.outstanding}
        />
      </div>

      {/* Studio Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-[#0B1221] border border-[#233452] rounded-xl">
          <button
            type="button"
            onClick={() => setStudioTab('poster')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              studioTab === 'poster'
                ? 'bg-[#1D4ED8] text-white'
                : 'text-[#9BB0CD] hover:text-white'
            }`}
          >
            Official Notice Poster (PNG)
          </button>
          <button
            type="button"
            onClick={() => setStudioTab('dues')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              studioTab === 'dues'
                ? 'bg-[#1D4ED8] text-white'
                : 'text-[#9BB0CD] hover:text-white'
            }`}
          >
            Dues &amp; Arrears Broadcasts
          </button>
        </div>
      </div>

      {studioTab === 'poster' ? (
        <div className="space-y-6">
          <NoticePosterStudio
            canEditAdmin={canEditAdmin}
            onPublishAnnouncement={publishAnnouncement}
          />

          {/* Chronological Notice Timeline */}
          <SpotCard delay={0.12} pulseStamp={pulsedKeys.notices} className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#2A2F3A]">
              <div>
                <h2 className="text-[14px] sm:text-[15px] font-semibold text-[#EDEFF3] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#3DD6C6]" />
                  <span>Published Notice Timeline ({announcements.length})</span>
                </h2>
                <p className="text-[12px] text-[#9AA4B2] mt-0.5">
                  Chronological history of official notices sent to club members
                </p>
              </div>
              {canEditAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setAnnFeedback(null);
                    setAnnouncementModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A2F3A] bg-[#1F232C] hover:bg-[#2A2F3A] text-xs font-semibold text-[#5B8DEF] cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>New Notice</span>
                </button>
              )}
            </div>

            {announcements.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#9AA4B2]">
                No data yet — published notices will appear here chronologically.
              </div>
            ) : (
              <div className="relative pl-6 space-y-3">
                <span aria-hidden="true" className="absolute left-[9px] top-2 bottom-2 w-px bg-[#2A2F3A]" />
                {announcements.slice(0, 12).map((ann) => {
                  const dotColor =
                    ann.category === 'urgent'
                      ? 'bg-[#F06A6A]'
                      : ann.category === 'finance'
                      ? 'bg-[#D6AC62]'
                      : ann.category === 'event'
                      ? 'bg-[#3DD6C6]'
                      : 'bg-[#5B8DEF]';
                  const badgeTone =
                    ann.category === 'urgent'
                      ? 'bg-[#F06A6A]/12 text-[#F06A6A]'
                      : ann.category === 'finance'
                      ? 'bg-[#D6AC62]/15 text-[#D6AC62]'
                      : ann.category === 'event'
                      ? 'bg-[#3DD6C6]/12 text-[#3DD6C6]'
                      : 'bg-[#5B8DEF]/12 text-[#7CA7FF]';

                  return (
                    <article
                      key={`tl-${ann.id}`}
                      className="relative rounded-xl border border-[#2A2F3A] bg-[#121419]/80 hover:bg-[#1F232C]/75 p-3.5 transition-colors space-y-1.5"
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute -left-[20px] top-4 w-3 h-3 rounded-full border-2 border-[#171A21] ${dotColor}`}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className={`px-2 py-0.5 rounded-md font-semibold capitalize ${badgeTone}`}>
                          {ann.category}
                        </span>
                        <span className="text-[#9AA4B2] tabular-nums">{formatDate(ann.created_at)}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-[#EDEFF3]">{ann.title}</h3>
                      <p className="text-xs text-[#9AA4B2] leading-relaxed line-clamp-2 whitespace-pre-line">
                        {ann.body}
                      </p>
                      <div className="flex items-center justify-between pt-1 text-[11px] text-[#9AA4B2]">
                        <span>By {ann.author_name}</span>
                        {canEditAdmin &&
                          (deletingAnnId === ann.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  deleteAnnouncement(ann.id);
                                  setDeletingAnnId(null);
                                }}
                                className="px-2 py-0.5 rounded bg-rose-600 text-white font-semibold cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingAnnId(null)}
                                className="px-1.5 py-0.5 text-[#9AA4B2] hover:text-white cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeletingAnnId(ann.id)}
                              className="p-1 text-[#9AA4B2] hover:text-[#F06A6A] rounded-md hover:bg-[#F06A6A]/10 cursor-pointer"
                              title="Delete Announcement"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </SpotCard>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
          <div className="xl:col-span-7 flex flex-col min-w-0">
            <ClubGroupNoticeStudio
              selectedMonth={selectedMonth}
              selectedYear={selectedYear}
              canEditAdmin={canEditAdmin}
              onOpenIndividualNoticeModal={() => setDueReminderModalOpen(true)}
            />
          </div>

        {/* Club Announcements Bulletin */}
        <section className="xl:col-span-5 surface-card rounded-2xl overflow-hidden flex flex-col min-w-0">
          <div className="px-5 py-4 border-b border-[#233452] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#D6AC62]/15 border border-[#D6AC62]/30 text-[#F0C56E] flex items-center justify-center shrink-0">
                <Megaphone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-[#F3F6FC] truncate">
                  Club Announcements ({announcements.length})
                </h2>
                <p className="text-[11px] text-[#9BB0CD] truncate">
                  Portal noticeboard delivered to all members
                </p>
              </div>
            </div>

            {canEditAdmin && (
              <button
                type="button"
                onClick={() => {
                  setAnnFeedback(null);
                  setAnnouncementModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#60A5FA] hover:bg-[#17243C] border border-[#233452] rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto max-h-[440px] xl:max-h-[620px] divide-y divide-[#233452]">
            {announcements.length === 0 ? (
              <div className="py-16 px-6 text-center space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#17243C] border border-[#233452] text-[#F0C56E] flex items-center justify-center mx-auto">
                  <Megaphone className="w-4 h-4" />
                </div>
                <p className="text-xs font-semibold text-slate-200">
                  No club announcements published yet.
                </p>
                {canEditAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setAnnFeedback(null);
                      setAnnouncementModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Publish First Announcement</span>
                  </button>
                )}
              </div>
            ) : (
              announcements.map((ann) => (
                <article
                  key={ann.id}
                  className="px-5 py-4 hover:bg-[#17243C]/45 transition-colors space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="font-semibold capitalize text-[#F0C56E]">
                      {ann.category}
                    </span>
                    <span className="text-[#9BB0CD] tabular-nums">
                      {formatDate(ann.created_at)}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-[#F3F6FC] leading-snug">
                    {ann.title}
                  </h3>

                  <p className="text-xs text-[#9BB0CD] leading-relaxed whitespace-pre-line">
                    {ann.body}
                  </p>

                  <div className="pt-1.5 flex items-center justify-between gap-2 text-[11px] font-mono text-[#9BB0CD]">
                    <span className="truncate">By {ann.author_name}</span>

                    {canEditAdmin &&
                      (deletingAnnId === ann.id ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              deleteAnnouncement(ann.id);
                              setDeletingAnnId(null);
                            }}
                            className="px-2 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingAnnId(null)}
                            className="px-1.5 py-0.5 text-[#9BB0CD] hover:text-white text-[10px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDeletingAnnId(ann.id)}
                          className="p-1 text-[#9BB0CD] hover:text-rose-400 rounded-md hover:bg-rose-950/30 cursor-pointer shrink-0"
                          title="Delete Announcement"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ))}
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      </div>
      )}

      {canEditAdmin && (
        <>
          <SendDueReminderModal
            isOpen={dueReminderModalOpen}
            onClose={() => setDueReminderModalOpen(false)}
            initialMonth={selectedMonth}
            initialYear={selectedYear}
          />

          <Modal
            isOpen={announcementModalOpen}
            onClose={() => setAnnouncementModalOpen(false)}
            title="Publish Club Announcement"
            subtitle="Broadcasts an instant notification to all club members"
            icon={<Megaphone className="w-4 h-4" />}
            maxWidthClass="max-w-lg"
          >
            <form onSubmit={handlePublishAnnouncement} className="space-y-4 text-xs">
              {annFeedback && (
                <div
                  className={`p-3 rounded-xl border font-semibold ${
                    annFeedback.type === 'success'
                      ? 'bg-[#0369A1]/15 text-[#38BDF8] border-[#38BDF8]/30'
                      : 'bg-rose-950/40 text-rose-300 border-rose-800/40'
                  }`}
                >
                  {annFeedback.text}
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-200 mb-1.5">Category</label>
                <select
                  value={annCategory}
                  onChange={(e) => setAnnCategory(e.target.value as AnnouncementCategory)}
                  className="w-full px-3 py-2 bg-[#17243C] border border-[#233452] rounded-xl text-xs text-[#F3F6FC] focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8] cursor-pointer"
                >
                  <option value="general" className="bg-[#111B2E] text-slate-100">General Notice</option>
                  <option value="finance" className="bg-[#111B2E] text-slate-100">Financial / Dues Notice</option>
                  <option value="event" className="bg-[#111B2E] text-slate-100">Club Event / Gathering</option>
                  <option value="urgent" className="bg-[#111B2E] text-slate-100">Urgent Alert</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-200 mb-1.5">Headline</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Monthly Meeting & December Dues Schedule"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-[#17243C] border border-[#233452] rounded-xl text-xs text-[#F3F6FC] focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-200 mb-1.5">
                  Announcement Message
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Write the full announcement details for members..."
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  className="w-full px-3 py-2 bg-[#17243C] border border-[#233452] rounded-xl text-xs text-[#F3F6FC] focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#233452]">
                <button
                  type="button"
                  onClick={() => setAnnouncementModalOpen(false)}
                  className="px-4 py-2 font-semibold text-slate-300 hover:bg-[#17243C] rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={annSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{annSaving ? 'Publishing...' : 'Publish to All Members'}</span>
                </button>
              </div>
            </form>
          </Modal>
        </>
      )}
    </PageTransition>
  );
};
