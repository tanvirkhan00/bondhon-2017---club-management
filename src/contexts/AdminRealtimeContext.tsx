import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { getSupabaseClient, isSupabaseConfigured } from '../services/supabase/client';
import { useAuth } from '../hooks/useAuth';
import { useClubData } from '../hooks/useClubData';
import { INITIAL_MEMBERS } from '../lib/mockData';
import { formatBDT, getMonthName } from '../utils/formatters';

export type RealtimeConnectionStatus = 'live' | 'reconnecting' | 'offline';
export type RealtimePulseKey =
  | 'pulse'
  | 'collected'
  | 'outstanding'
  | 'members'
  | 'bank'
  | 'expenses'
  | 'projects'
  | 'notices';

export interface LiveActivityEvent {
  id: string;
  table: string;
  eventType: string;
  title: string;
  detail: string;
  memberId?: string | null;
  memberCode?: string | null;
  memberName?: string | null;
  memberPhoto?: string | null;
  amount?: number | null;
  createdAt: string;
}

export interface LivePaymentToast {
  id: string;
  memberName: string;
  memberPhoto?: string | null;
  amount: number;
  periodLabel: string;
  createdAt: string;
}

interface AdminRealtimeContextValue {
  status: RealtimeConnectionStatus;
  lastUpdatedAt: number;
  secondsAgo: number;
  liveEvents: LiveActivityEvent[];
  pulsedKeys: Record<RealtimePulseKey, number>;
  toasts: LivePaymentToast[];
  dismissToast: (id: string) => void;
  isTabVisible: boolean;
}

const AdminRealtimeContext = createContext<AdminRealtimeContextValue | null>(null);

const STATIC_AVATAR_BY_CODE = new Map(
  INITIAL_MEMBERS.filter((m) => m.profile_image_url).map((m) => [
    m.member_code.toUpperCase(),
    m.profile_image_url as string,
  ])
);

const INITIAL_PULSES: Record<RealtimePulseKey, number> = {
  pulse: 0,
  collected: 0,
  outstanding: 0,
  members: 0,
  bank: 0,
  expenses: 0,
  projects: 0,
  notices: 0,
};

export const AdminRealtimeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const { members, refreshData, refreshNotifications } = useClubData();

  const configured = isSupabaseConfigured();
  const [status, setStatus] = useState<RealtimeConnectionStatus>(() => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline';
    if (!configured) return 'offline';
    return 'reconnecting';
  });
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number>(() => Date.now());
  const [secondsAgo, setSecondsAgo] = useState<number>(0);
  const [liveEvents, setLiveEvents] = useState<LiveActivityEvent[]>([]);
  const [pulsedKeys, setPulsedKeys] = useState<Record<RealtimePulseKey, number>>(INITIAL_PULSES);
  const [toasts, setToasts] = useState<LivePaymentToast[]>([]);
  const [isTabVisible, setIsTabVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : document.visibilityState === 'visible'
  );

  const membersRef = useRef(members);
  membersRef.current = members;
  const refreshTimerRef = useRef<number | null>(null);
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  const resolveMemberMeta = useCallback((memberId?: string | null, memberCode?: string | null) => {
    const list = membersRef.current;
    const match =
      (memberId && list.find((m) => m.id === memberId)) ||
      (memberCode &&
        list.find((m) => m.member_code.toUpperCase() === memberCode.toUpperCase())) ||
      null;
    const code = match?.member_code || memberCode || null;
    const photo =
      (match?.profile_image_url || '').trim() ||
      (code ? STATIC_AVATAR_BY_CODE.get(code.toUpperCase()) : null) ||
      null;
    return {
      memberId: match?.id || memberId || null,
      memberCode: code,
      memberName: match?.full_name || null,
      memberPhoto: photo,
    };
  }, []);

  const triggerPulse = useCallback((keys: RealtimePulseKey[]) => {
    const stamp = Date.now();
    setPulsedKeys((prev) => {
      const next = { ...prev };
      keys.forEach((k) => {
        next[k] = stamp;
      });
      return next;
    });
  }, []);

  const scheduleRefresh = useCallback(
    (includeNotifications = false) => {
      setLastUpdatedAt(Date.now());
      setSecondsAgo(0);
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current);
      }
      refreshTimerRef.current = window.setTimeout(() => {
        refreshTimerRef.current = null;
        void refreshData();
        if (includeNotifications) {
          void refreshNotifications();
        }
      }, 450);
    },
    [refreshData, refreshNotifications]
  );

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushPaymentToast = useCallback(
    (toast: LivePaymentToast) => {
      setToasts((prev) => [toast, ...prev].slice(0, 3));
      const timer = window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== toast.id));
        toastTimersRef.current.delete(toast.id);
      }, 5500);
      toastTimersRef.current.set(toast.id, timer);
    },
    []
  );

  const pushLiveEvent = useCallback((event: LiveActivityEvent) => {
    setLiveEvents((prev) => [event, ...prev.filter((e) => e.id !== event.id)].slice(0, 24));
  }, []);

  // Track tab visibility so ambient animations pause cleanly off-tab
  useEffect(() => {
    const onVisibility = () => {
      const visible = document.visibilityState === 'visible';
      setIsTabVisible(visible);
      if (visible) {
        setSecondsAgo(Math.max(0, Math.floor((Date.now() - lastUpdatedAt) / 1000)));
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [lastUpdatedAt]);

  // "Updated Xs ago" ticker (pauses when tab hidden)
  useEffect(() => {
    if (!isTabVisible) return;
    const interval = window.setInterval(() => {
      setSecondsAgo(Math.max(0, Math.floor((Date.now() - lastUpdatedAt) / 1000)));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [lastUpdatedAt, isTabVisible]);

  // Track real browser online/offline state
  useEffect(() => {
    const handleOffline = () => setStatus('offline');
    const handleOnline = () => {
      setStatus(configured ? 'reconnecting' : 'offline');
      if (configured) {
        void refreshData();
      }
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [configured, refreshData]);

  // Supabase Realtime postgres_changes subscription with clean teardown
  useEffect(() => {
    const client = getSupabaseClient();
    if (!user || !configured || !client) {
      setStatus('offline');
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline');
    } else {
      setStatus('reconnecting');
    }

    const channel = client
      .channel(`admin-analytics-live-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'monthly_dues' },
        (payload) => {
          const row = (payload.new || payload.old || {}) as Record<string, unknown>;
          const prevRow = (payload.old || {}) as Record<string, unknown>;
          const member = resolveMemberMeta(
            typeof row.member_id === 'string' ? row.member_id : null,
            null
          );
          const paidNow = Number(row.amount_paid || 0);
          const fineNow = Number(row.fine_paid || 0);
          const paidBefore = Number(prevRow.amount_paid || 0);
          const fineBefore = Number(prevRow.fine_paid || 0);
          const monthNum = Number(row.month || 0);
          const yearNum = Number(row.year || 0);
          const periodLabel =
            monthNum >= 1 && monthNum <= 12 && yearNum > 0
              ? `${getMonthName(monthNum).slice(0, 3)} ${yearNum}`
              : 'Monthly due';
          const deltaPaid = Math.max(0, paidNow - paidBefore) + Math.max(0, fineNow - fineBefore);
          const totalNow = paidNow + fineNow;
          const isNewPayment =
            (payload.eventType === 'INSERT' && totalNow > 0) ||
            (payload.eventType === 'UPDATE' && deltaPaid > 0);
          const displayAmount = payload.eventType === 'UPDATE' && deltaPaid > 0 ? deltaPaid : totalNow;

          const nowIso = new Date().toISOString();
          pushLiveEvent({
            id: `rt-due-${String(row.id || Date.now())}-${Date.now()}`,
            table: 'monthly_dues',
            eventType: payload.eventType,
            title: isNewPayment
              ? 'Payment recorded'
              : payload.eventType === 'DELETE'
              ? 'Payment record removed'
              : 'Due entry updated',
            detail: `${member.memberName || 'Member'} · ${periodLabel}${
              displayAmount > 0 ? ` · ${formatBDT(displayAmount)}` : ''
            }`,
            memberId: member.memberId,
            memberCode: member.memberCode,
            memberName: member.memberName,
            memberPhoto: member.memberPhoto,
            amount: displayAmount > 0 ? displayAmount : null,
            createdAt: nowIso,
          });

          if (isNewPayment && displayAmount > 0) {
            pushPaymentToast({
              id: `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              memberName: member.memberName || 'Member',
              memberPhoto: member.memberPhoto,
              amount: displayAmount,
              periodLabel,
              createdAt: nowIso,
            });
          }

          triggerPulse(['pulse', 'collected', 'outstanding']);
          scheduleRefresh(true);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'members' },
        (payload) => {
          const row = (payload.new || payload.old || {}) as Record<string, unknown>;
          const member = resolveMemberMeta(
            typeof row.id === 'string' ? row.id : null,
            typeof row.member_code === 'string' ? row.member_code : null
          );
          const name =
            (typeof row.full_name === 'string' && row.full_name) || member.memberName || 'Member';
          pushLiveEvent({
            id: `rt-mem-${String(row.id || Date.now())}-${Date.now()}`,
            table: 'members',
            eventType: payload.eventType,
            title:
              payload.eventType === 'INSERT'
                ? 'Member added'
                : payload.eventType === 'DELETE'
                ? 'Member removed'
                : 'Member updated',
            detail: `${name}${member.memberCode ? ` · ${member.memberCode}` : ''}`,
            memberId: member.memberId,
            memberCode: member.memberCode,
            memberName: name,
            memberPhoto: member.memberPhoto,
            createdAt: new Date().toISOString(),
          });
          triggerPulse(['members', 'pulse']);
          scheduleRefresh(false);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bank_deposits' },
        (payload) => {
          const row = (payload.new || payload.old || {}) as Record<string, unknown>;
          const entryType = String(row.entry_type || 'deposit');
          const amt = Number(row.amount || 0);
          pushLiveEvent({
            id: `rt-bank-${String(row.id || Date.now())}-${Date.now()}`,
            table: 'bank_deposits',
            eventType: payload.eventType,
            title:
              entryType === 'interest'
                ? 'Bank interest updated'
                : entryType === 'charge'
                ? 'Bank charge updated'
                : entryType === 'withdrawal'
                ? 'Bank withdrawal updated'
                : 'Bank deposit updated',
            detail: amt > 0 ? formatBDT(amt) : 'Treasury ledger updated',
            amount: amt > 0 ? amt : null,
            createdAt: new Date().toISOString(),
          });
          triggerPulse(['bank', 'pulse']);
          scheduleRefresh(false);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'club_expenses' },
        (payload) => {
          const row = (payload.new || payload.old || {}) as Record<string, unknown>;
          const amt = Number(row.amount || 0);
          const titleText =
            typeof row.title === 'string' && row.title.trim() ? row.title.trim() : 'Club expense';
          pushLiveEvent({
            id: `rt-exp-${String(row.id || Date.now())}-${Date.now()}`,
            table: 'club_expenses',
            eventType: payload.eventType,
            title: 'Club expense updated',
            detail: `${titleText}${amt > 0 ? ` · ${formatBDT(amt)}` : ''}`,
            amount: amt > 0 ? amt : null,
            createdAt: new Date().toISOString(),
          });
          triggerPulse(['expenses', 'pulse']);
          scheduleRefresh(false);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'club_projects' },
        (payload) => {
          const row = (payload.new || payload.old || {}) as Record<string, unknown>;
          const name =
            typeof row.name === 'string' && row.name.trim() ? row.name.trim() : 'Club project';
          pushLiveEvent({
            id: `rt-proj-${String(row.id || Date.now())}-${Date.now()}`,
            table: 'club_projects',
            eventType: payload.eventType,
            title: 'Project ledger updated',
            detail: name,
            createdAt: new Date().toISOString(),
          });
          triggerPulse(['projects', 'pulse']);
          scheduleRefresh(false);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'member_fees' },
        (payload) => {
          const row = (payload.new || payload.old || {}) as Record<string, unknown>;
          const member = resolveMemberMeta(
            typeof row.member_id === 'string' ? row.member_id : null,
            null
          );
          const amt = Number(row.amount || 0);
          pushLiveEvent({
            id: `rt-fee-${String(row.id || Date.now())}-${Date.now()}`,
            table: 'member_fees',
            eventType: payload.eventType,
            title: 'Admission fee updated',
            detail: `${member.memberName || 'Member'}${amt > 0 ? ` · ${formatBDT(amt)}` : ''}`,
            memberId: member.memberId,
            memberCode: member.memberCode,
            memberName: member.memberName,
            memberPhoto: member.memberPhoto,
            amount: amt > 0 ? amt : null,
            createdAt: new Date().toISOString(),
          });
          triggerPulse(['pulse', 'collected']);
          scheduleRefresh(false);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'announcements' },
        (payload) => {
          const row = (payload.new || payload.old || {}) as Record<string, unknown>;
          const titleText =
            typeof row.title === 'string' && row.title.trim() ? row.title.trim() : 'Notice updated';
          pushLiveEvent({
            id: `rt-notice-${String(row.id || Date.now())}-${Date.now()}`,
            table: 'announcements',
            eventType: payload.eventType,
            title: payload.eventType === 'INSERT' ? 'Notice published' : 'Notice updated',
            detail: titleText,
            createdAt: new Date().toISOString(),
          });
          triggerPulse(['notices']);
          scheduleRefresh(true);
        }
      )
      .subscribe((subStatus) => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setStatus('offline');
          return;
        }
        if (subStatus === 'SUBSCRIBED') {
          setStatus('live');
          setLastUpdatedAt(Date.now());
          setSecondsAgo(0);
        } else if (subStatus === 'CHANNEL_ERROR' || subStatus === 'TIMED_OUT') {
          setStatus('reconnecting');
        } else if (subStatus === 'CLOSED') {
          setStatus('offline');
        }
      });

    return () => {
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
      toastTimersRef.current.forEach((t) => window.clearTimeout(t));
      toastTimersRef.current.clear();
      client.removeChannel(channel);
    };
  }, [
    user,
    configured,
    resolveMemberMeta,
    pushLiveEvent,
    pushPaymentToast,
    triggerPulse,
    scheduleRefresh,
  ]);

  const value = useMemo<AdminRealtimeContextValue>(
    () => ({
      status,
      lastUpdatedAt,
      secondsAgo,
      liveEvents,
      pulsedKeys,
      toasts,
      dismissToast,
      isTabVisible,
    }),
    [status, lastUpdatedAt, secondsAgo, liveEvents, pulsedKeys, toasts, dismissToast, isTabVisible]
  );

  return <AdminRealtimeContext.Provider value={value}>{children}</AdminRealtimeContext.Provider>;
};

export function useAdminRealtime(): AdminRealtimeContextValue {
  const ctx = useContext(AdminRealtimeContext);
  if (!ctx) {
    return {
      status: 'offline',
      lastUpdatedAt: Date.now(),
      secondsAgo: 0,
      liveEvents: [],
      pulsedKeys: INITIAL_PULSES,
      toasts: [],
      dismissToast: () => {},
      isTabVisible: true,
    };
  }
  return ctx;
}

export function formatSecondsAgo(seconds: number): string {
  if (seconds < 5) return 'Just now';
  if (seconds < 60) return `Updated ${seconds}s ago`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `Updated ${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `Updated ${hrs}h ago`;
}
