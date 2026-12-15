import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useClubData } from '../hooks/useClubData';
import { useAuth } from '../hooks/useAuth';
import { ClubAnnouncement, ClubNotification } from '../types';
import { INITIAL_MEMBERS } from '../lib/mockData';
import { buildWhatsAppBirthdayWishUrl } from '../utils/birthdayUtils';
import { formatBDT } from '../utils/formatters';
import { Modal } from './ui/Modal';
import {
  Bell,
  CheckCheck,
  RefreshCw,
  Trash2,
  Megaphone,
  Receipt,
  Cake,
  LogIn,
  LogOut,
  KeyRound,
  Send,
  Phone,
  Sparkles,
  MessageCircle,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';

type FilterTab = 'all' | 'activity' | 'announcements' | 'payments' | 'birthdays';

interface NotificationCenterProps {
  scope?: 'admin' | 'member';
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({ scope = 'member' }) => {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const {
    notifications,
    adminNotifications,
    announcements,
    unreadNotificationCount,
    adminUnreadNotificationCount,
    myMemberRecord,
    memberDirectory,
    members,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    clearNotifications,
    refreshNotifications,
  } = useClubData();

  const activeNotifications = scope === 'admin' ? adminNotifications : notifications;
  const activeUnreadCount = scope === 'admin' ? adminUnreadNotificationCount : unreadNotificationCount;

  const [open, setOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<{
    title: string;
    body: string;
    category: string;
    authorName: string;
    createdAt: string;
  } | null>(null);
  const [selectedPaymentNotif, setSelectedPaymentNotif] = useState<ClubNotification | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshNotifications();
    setRefreshing(false);
  };

  const unreadBirthdaysCount = useMemo(
    () => activeNotifications.filter((n) => n.event_type === 'birthday_reminder' && !n.is_read).length,
    [activeNotifications]
  );

  const unreadPaymentsCount = useMemo(
    () =>
      activeNotifications.filter(
        (n) => (n.event_type === 'payment_recorded' || n.event_type === 'payment_notice') && !n.is_read
      ).length,
    [activeNotifications]
  );

  const unreadActivityCount = useMemo(
    () =>
      activeNotifications.filter(
        (n) =>
          (n.event_type === 'member_login' ||
            n.event_type === 'member_logout' ||
            n.event_type === 'password_changed' ||
            n.event_type === 'profile_updated') &&
          !n.is_read
      ).length,
    [activeNotifications]
  );

  const phoneByMemberLookup = useMemo(() => {
    const byId = new Map<string, string>();
    const byCode = new Map<string, string>();
    const add = (id?: string | null, code?: string | null, phone?: string | null) => {
      const clean = (phone || '').trim();
      if (!clean) return;
      if (id && !byId.has(id)) byId.set(id, clean);
      if (code && !byCode.has(code.toUpperCase())) byCode.set(code.toUpperCase(), clean);
    };
    members.forEach((m) => add(m.id, m.member_code, m.phone));
    memberDirectory.forEach((d) => add(d.id, d.member_code, d.phone));
    INITIAL_MEMBERS.forEach((m) => add(m.id, m.member_code, m.phone));
    return { byId, byCode };
  }, [members, memberDirectory]);

  const filteredNotifications = useMemo(() => {
    return activeNotifications.filter((n) => {
      if (activeTab === 'activity') {
        return (
          n.event_type === 'member_login' ||
          n.event_type === 'member_logout' ||
          n.event_type === 'password_changed' ||
          n.event_type === 'profile_updated'
        );
      }
      if (activeTab === 'announcements') return n.event_type === 'announcement';
      if (activeTab === 'payments') {
        return n.event_type === 'payment_recorded' || n.event_type === 'payment_notice';
      }
      if (activeTab === 'birthdays') return n.event_type === 'birthday_reminder';
      return true;
    });
  }, [activeNotifications, activeTab]);

  const handleNotificationClick = async (n: ClubNotification) => {
    if (!n.is_read) {
      await markNotificationAsRead(n.id);
    }

    if (n.event_type === 'announcement') {
      const linked: ClubAnnouncement | undefined = announcements.find(
        (a) => a.id === n.announcement_id
      );
      const meta = n.metadata || {};
      const fullBody =
        linked?.body ||
        (typeof meta.body === 'string' ? meta.body : '') ||
        (typeof meta.fullBody === 'string' ? meta.fullBody : '') ||
        n.message;
      const category =
        linked?.category ||
        (typeof meta.category === 'string' ? meta.category : 'general');
      const authorName = linked?.author_name || n.member_name || 'Club Admin';

      setSelectedAnnouncement({
        title: linked?.title || n.title,
        body: fullBody,
        category,
        authorName,
        createdAt: linked?.created_at || n.created_at,
      });
      setOpen(false);
      return;
    }

    if (n.event_type === 'payment_recorded' || n.event_type === 'payment_notice') {
      setSelectedPaymentNotif(n);
      setOpen(false);
    }
  };

  const getEventIcon = (eventType: string) => {
    switch (eventType) {
      case 'announcement':
        return <Megaphone className="w-3.5 h-3.5 text-[#92600A] dark:text-[#F0C56E]" />;
      case 'payment_recorded':
        return <Receipt className="w-3.5 h-3.5 text-[#15803D] dark:text-[#4ADE80]" />;
      case 'birthday_reminder':
        return <Cake className="w-3.5 h-3.5 text-[#D6AC62]" />;
      case 'member_login':
        return <LogIn className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />;
      case 'member_logout':
        return <LogOut className="w-3.5 h-3.5 text-rose-500" />;
      case 'password_changed':
        return <KeyRound className="w-3.5 h-3.5 text-[#92600A] dark:text-[#F0C56E]" />;
      case 'payment_notice':
        return <Send className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#38BDF8]" />;
      default:
        return <Phone className="w-3.5 h-3.5 text-[#18294A] dark:text-slate-300" />;
    }
  };

  const formatTimeAgo = (iso: string) => {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  };

  const paymentMeta = selectedPaymentNotif?.metadata || {};

  return (
    <>
      <div className="relative" ref={containerRef}>
        <button
          type="button"
          onClick={() => {
            const next = !open;
            setOpen(next);
            if (next) handleRefresh();
          }}
          className="relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#0F1B2E] dark:text-slate-200 hover:bg-[#EFF3F9] dark:hover:bg-[#17243C] border border-transparent hover:border-[#DFE6F0] dark:hover:border-[#233452] transition-colors cursor-pointer"
          aria-label="Notifications"
          title={scope === 'admin' ? 'Admin Activity & Notices' : 'My Notifications & Receipts'}
        >
          <motion.div
            animate={
              activeUnreadCount > 0
                ? { rotate: [0, -14, 12, -8, 6, 0] }
                : { rotate: 0 }
            }
            transition={{
              duration: 0.7,
              repeat: activeUnreadCount > 0 ? Infinity : 0,
              repeatDelay: 4.5,
            }}
          >
            <Bell className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
          </motion.div>

          {activeUnreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center shadow-xs tabular-nums">
              {activeUnreadCount > 9 ? '9+' : activeUnreadCount}
            </span>
          )}
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.98 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="fixed left-3 right-3 top-[60px] sm:top-auto sm:left-auto sm:right-0 sm:absolute sm:mt-2 sm:w-[400px] bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] rounded-2xl shadow-[0_20px_50px_-12px_rgba(0,0,0,0.45)] z-50 overflow-hidden"
            >
              {/* Header */}
              <div className="px-4 py-3 border-b border-[#DFE6F0] dark:border-[#233452] flex items-center justify-between gap-2 bg-[#EFF3F9]/80 dark:bg-[#0F1B33]/75">
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-[#0F1B2E] dark:text-[#F3F6FC] tabular-nums truncate">
                    {scope === 'admin' ? 'Admin Alerts' : 'My Notifications'} ({activeUnreadCount} unread)
                  </h3>
                  <p className="text-[10px] text-[#4E5E78] dark:text-[#9BB0CD] truncate">
                    {scope === 'admin'
                      ? 'Member logins, profile edits, member messages & broadcasts'
                      : 'Personal receipts, dues notices, announcements & birthdays'}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleRefresh}
                    className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] hover:bg-white dark:hover:bg-[#18294A] cursor-pointer"
                    title="Refresh"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  </button>
                  {activeUnreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => markAllNotificationsAsRead(scope)}
                      className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 cursor-pointer"
                      title="Mark all as read"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {scope === 'admin' && isAdmin && activeNotifications.some((n) => (n.audience || 'admin') === 'admin') && (
                    <button
                      type="button"
                      onClick={clearNotifications}
                      className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#4E5E78] dark:text-[#9BB0CD] hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      title="Clear admin logs"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="px-3 py-2 border-b border-[#DFE6F0] dark:border-[#233452] flex items-center gap-1.5 overflow-x-auto bg-[#F6F7FB] dark:bg-[#0D172B]">
                {(
                  [
                    { id: 'all', label: 'All' },
                    ...(scope === 'admin'
                      ? [
                          {
                            id: 'activity' as const,
                            label:
                              unreadActivityCount > 0
                                ? `Activity (${unreadActivityCount})`
                                : 'Activity',
                          },
                        ]
                      : []),
                    { id: 'announcements', label: 'Announcements' },
                    {
                      id: 'payments',
                      label:
                        unreadPaymentsCount > 0
                          ? `Payments (${unreadPaymentsCount})`
                          : 'Payments',
                    },
                    {
                      id: 'birthdays',
                      label:
                        unreadBirthdaysCount > 0
                          ? `Birthdays (${unreadBirthdaysCount})`
                          : 'Birthdays',
                    },
                  ] as { id: FilterTab; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap tabular-nums shrink-0 ${
                      activeTab === tab.id
                        ? 'bg-[#1D4ED8] text-white'
                        : 'text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B2E] dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* List */}
              <div className="max-h-[65dvh] sm:max-h-80 overflow-y-auto divide-y divide-[#DFE6F0] dark:divide-[#233452]">
                {filteredNotifications.length === 0 ? (
                  <div className="py-10 px-4 text-center space-y-1.5">
                    <Bell className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
                    <p className="text-xs font-medium text-[#4E5E78] dark:text-[#9BB0CD]">
                      No notifications in this category yet.
                    </p>
                  </div>
                ) : (
                  filteredNotifications.map((n) => {
                    const isSelfBirthday =
                      n.event_type === 'birthday_reminder' &&
                      myMemberRecord &&
                      (n.member_id === myMemberRecord.id ||
                        (n.member_code && n.member_code === myMemberRecord.member_code));

                    const birthdayPhone =
                      n.event_type === 'birthday_reminder' && !isSelfBirthday
                        ? (n.member_id ? phoneByMemberLookup.byId.get(n.member_id) : undefined) ||
                          (n.member_code
                            ? phoneByMemberLookup.byCode.get(n.member_code.toUpperCase())
                            : undefined) ||
                          null
                        : null;

                    const metaDays =
                      n.metadata && typeof n.metadata.days_until === 'number'
                        ? n.metadata.days_until
                        : n.title.toLowerCase().includes('happy birthday')
                        ? 0
                        : 1;

                    const whatsappWishHref =
                      n.event_type === 'birthday_reminder' && !isSelfBirthday
                        ? buildWhatsAppBirthdayWishUrl({
                            recipientName: n.member_name,
                            senderName: myMemberRecord?.full_name || null,
                            daysUntil: metaDays,
                            phone: birthdayPhone,
                          })
                        : null;

                    const isActionablePayment =
                      n.event_type === 'payment_recorded' || n.event_type === 'payment_notice';

                    return (
                      <div
                        key={n.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleNotificationClick(n)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleNotificationClick(n);
                          }
                        }}
                        className={`w-full text-left p-3.5 flex items-start gap-3 cursor-pointer transition-colors hover:bg-[#EFF3F9] dark:hover:bg-[#17243C] ${
                          !n.is_read ? 'bg-[#1D4ED8]/6 dark:bg-[#1D4ED8]/14' : ''
                        }`}
                      >
                        <div className="w-7 h-7 rounded-full bg-white dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] flex items-center justify-center shrink-0 mt-0.5">
                          {getEventIcon(n.event_type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#0F1B2E] dark:text-[#F3F6FC] truncate">
                              {n.title}
                            </span>
                            <span className="text-[10px] text-[#4E5E78] dark:text-[#9BB0CD] shrink-0 tabular-nums">
                              {formatTimeAgo(n.created_at)}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#4E5E78] dark:text-slate-300 mt-0.5 leading-relaxed line-clamp-2">
                            {n.message}
                          </p>
                          {n.event_type === 'announcement' && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA] mt-1">
                              <Sparkles className="w-3 h-3" />
                              <span>Tap to read full announcement</span>
                            </span>
                          )}
                          {isActionablePayment && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0369A1] dark:text-[#38BDF8] mt-1">
                              <ArrowRight className="w-3 h-3" />
                              <span>
                                {n.event_type === 'payment_recorded'
                                  ? 'Tap to view receipt details'
                                  : scope === 'admin'
                                  ? 'Tap to review message'
                                  : 'Tap to view dues notice'}
                              </span>
                            </span>
                          )}
                          {whatsappWishHref && (
                            <a
                              href={whatsappWishHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!n.is_read) {
                                  markNotificationAsRead(n.id);
                                }
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#15803D] dark:text-[#4ADE80] hover:underline mt-1.5"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>Wish on WhatsApp</span>
                            </a>
                          )}
                        </div>
                        {!n.is_read && (
                          <span className="w-2 h-2 rounded-full bg-[#1D4ED8] dark:bg-[#60A5FA] shrink-0 mt-1.5" />
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Full Announcement Detail Modal */}
      <Modal
        isOpen={Boolean(selectedAnnouncement)}
        onClose={() => setSelectedAnnouncement(null)}
        title={selectedAnnouncement?.title || 'Club Announcement'}
        subtitle={
          selectedAnnouncement
            ? `${selectedAnnouncement.category.toUpperCase()} · By ${selectedAnnouncement.authorName}`
            : ''
        }
        icon={<Megaphone className="w-4 h-4" />}
        maxWidthClass="max-w-lg"
      >
        {selectedAnnouncement && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] text-sm text-[#0F1B2E] dark:text-[#F3F6FC] leading-relaxed whitespace-pre-wrap">
              {selectedAnnouncement.body}
            </div>
            <div className="flex items-center justify-between text-xs text-[#4E5E78] dark:text-[#9BB0CD] font-mono">
              <span>Posted by {selectedAnnouncement.authorName}</span>
              <span>
                {new Date(selectedAnnouncement.createdAt).toLocaleString('en-GB', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: true,
                })}
              </span>
            </div>
          </div>
        )}
      </Modal>

      {/* Actionable Payment Confirmation / Notice Modal */}
      <Modal
        isOpen={Boolean(selectedPaymentNotif)}
        onClose={() => setSelectedPaymentNotif(null)}
        title={selectedPaymentNotif?.title || 'Payment Notification'}
        subtitle={
          selectedPaymentNotif
            ? `${selectedPaymentNotif.member_name}${
                selectedPaymentNotif.member_code ? ` · ${selectedPaymentNotif.member_code}` : ''
              }`
            : ''
        }
        icon={
          selectedPaymentNotif?.event_type === 'payment_recorded' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          ) : (
            <Receipt className="w-4 h-4" />
          )
        }
        maxWidthClass="max-w-md"
      >
        {selectedPaymentNotif && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] text-sm text-[#0F1B2E] dark:text-[#F3F6FC] leading-relaxed">
              {selectedPaymentNotif.message}
            </div>

            {selectedPaymentNotif.event_type === 'payment_recorded' && (
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl border border-[#DFE6F0] dark:border-[#233452] bg-white dark:bg-[#0D172B] font-mono tabular-nums">
                {typeof paymentMeta.receiptNumber === 'string' && (
                  <div>
                    <span className="text-[10px] text-[#4E5E78] dark:text-[#9BB0CD] block">
                      Receipt No.
                    </span>
                    <span className="font-bold text-[#0F1B2E] dark:text-white">
                      #{paymentMeta.receiptNumber}
                    </span>
                  </div>
                )}
                {typeof paymentMeta.totalPaid === 'number' && (
                  <div>
                    <span className="text-[10px] text-[#4E5E78] dark:text-[#9BB0CD] block">
                      Total Paid
                    </span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      {formatBDT(paymentMeta.totalPaid)}
                    </span>
                  </div>
                )}
                {typeof paymentMeta.paymentMethod === 'string' && (
                  <div>
                    <span className="text-[10px] text-[#4E5E78] dark:text-[#9BB0CD] block">
                      Method
                    </span>
                    <span className="font-semibold text-[#0F1B2E] dark:text-slate-200">
                      {paymentMeta.paymentMethod}
                    </span>
                  </div>
                )}
                {typeof paymentMeta.finePaid === 'number' && paymentMeta.finePaid > 0 && (
                  <div>
                    <span className="text-[10px] text-[#4E5E78] dark:text-[#9BB0CD] block">
                      Fine Included
                    </span>
                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                      {formatBDT(paymentMeta.finePaid)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {selectedPaymentNotif.event_type === 'payment_notice' &&
              Array.isArray(paymentMeta.periods) &&
              paymentMeta.periods.length > 0 && (
                <div className="p-3.5 rounded-xl border border-[#DFE6F0] dark:border-[#233452] bg-white dark:bg-[#0D172B] space-y-2.5 tabular-nums">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#4E5E78] dark:text-[#9BB0CD]">
                    <span>Month-by-Month Dues Breakdown</span>
                    {typeof paymentMeta.total_outstanding === 'number' && (
                      <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                        Total: {formatBDT(paymentMeta.total_outstanding)}
                      </span>
                    )}
                  </div>
                  <div className="max-h-36 overflow-y-auto divide-y divide-[#DFE6F0] dark:divide-[#233452]">
                    {(
                      paymentMeta.periods as {
                        label?: string;
                        principal?: number;
                        fine?: number;
                        total?: number;
                      }[]
                    ).map((period, idx) => (
                      <div key={idx} className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-medium text-[#0F1B2E] dark:text-slate-200">
                          {period.label || `Period ${idx + 1}`}
                        </span>
                        <span className="font-mono text-[#4E5E78] dark:text-[#9BB0CD]">
                          {formatBDT(Number(period.principal || 0))}
                          {Number(period.fine || 0) > 0 ? (
                            <span className="text-amber-600 dark:text-amber-400">
                              {' '}
                              + {formatBDT(Number(period.fine || 0))} জরিমানা
                            </span>
                          ) : null}{' '}
                          ={' '}
                          <strong className="text-rose-600 dark:text-rose-400">
                            {formatBDT(Number(period.total || 0))}
                          </strong>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#DFE6F0] dark:border-[#233452]">
              <span className="text-[11px] font-mono text-[#4E5E78] dark:text-[#9BB0CD]">
                {formatTimeAgo(selectedPaymentNotif.created_at)}
              </span>

              <button
                type="button"
                onClick={() => {
                  setSelectedPaymentNotif(null);
                  navigate(scope === 'admin' ? '/admin/payments' : '/member/payment-history');
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] cursor-pointer whitespace-nowrap"
              >
                <span>
                  {scope === 'admin' ? 'Open Monthly Dues' : 'View My Payment History'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};
