import React, { useMemo, useState } from 'react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
} from 'recharts';
import { useClubData } from '../../hooks/useClubData';
import { useAdminRealtime } from '../../contexts/AdminRealtimeContext';
import { AuditLogAction, AuditLogEntry } from '../../types';
import { formatDate } from '../../utils/formatters';
import { PageTransition } from '../../components/ui/MotionPrimitives';
import { Modal } from '../../components/ui/Modal';
import {
  ChartFrame,
  InteractiveButton,
  MemberAvatar,
  SpotCard,
} from '../../components/admin/analytics/AnalyticsPrimitives';
import { KpiSparkCard } from '../../components/admin/analytics/DashboardAnalyticsWidgets';
import { AuditActivityHeatmap } from '../../components/admin/analytics/PageHeroWidgets';
import {
  ShieldAlert,
  Search,
  RefreshCw,
  FilePlus2,
  FilePenLine,
  Trash2,
  MailPlus,
  KeyRound,
  Eye,
  Activity,
  X,
} from 'lucide-react';

const ACTION_META: Record<
  AuditLogAction,
  {
    label: string;
    color: string;
    dot: string;
    badge: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  INSERT: {
    label: 'Created',
    color: '#3FB984',
    dot: 'bg-[#3FB984]',
    badge: 'bg-[#3FB984]/12 text-[#3FB984] border-[#3FB984]/30',
    icon: FilePlus2,
  },
  UPDATE: {
    label: 'Updated',
    color: '#5B8DEF',
    dot: 'bg-[#5B8DEF]',
    badge: 'bg-[#5B8DEF]/12 text-[#7CA7FF] border-[#5B8DEF]/30',
    icon: FilePenLine,
  },
  DELETE: {
    label: 'Deleted',
    color: '#F06A6A',
    dot: 'bg-[#F06A6A]',
    badge: 'bg-[#F06A6A]/12 text-[#F06A6A] border-[#F06A6A]/30',
    icon: Trash2,
  },
  INVITE: {
    label: 'Invited',
    color: '#D6AC62',
    dot: 'bg-[#D6AC62]',
    badge: 'bg-[#D6AC62]/12 text-[#D6AC62] border-[#D6AC62]/30',
    icon: MailPlus,
  },
  ROLE_CHANGE: {
    label: 'Role Change',
    color: '#E5A84B',
    dot: 'bg-[#E5A84B]',
    badge: 'bg-[#E5A84B]/12 text-[#E5A84B] border-[#E5A84B]/30',
    icon: KeyRound,
  },
  SECURITY: {
    label: 'Security',
    color: '#9B8CFF',
    dot: 'bg-[#9B8CFF]',
    badge: 'bg-[#9B8CFF]/12 text-[#9B8CFF] border-[#9B8CFF]/30',
    icon: ShieldAlert,
  },
};

function toLocalIsoDate(timestamp: string): string {
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs)) return formatDate(iso);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return formatDate(iso);
}

export const AdminAuditLogs: React.FC = () => {
  const { auditLogs, refreshAuditLogs, isLiveSupabaseSynced } = useClubData();
  const { liveEvents, pulsedKeys, status } = useAdminRealtime();

  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<'all' | AuditLogAction>('all');
  const [entityFilter, setEntityFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(null);

  const entityTypes = useMemo(() => {
    const set = new Set<string>();
    auditLogs.forEach((l) => {
      if (l.entity_type) set.add(l.entity_type);
    });
    return Array.from(set).sort();
  }, [auditLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return auditLogs.filter((entry) => {
      if (actionFilter !== 'all' && entry.action !== actionFilter) return false;
      if (entityFilter !== 'all' && entry.entity_type !== entityFilter) return false;
      if (dateFilter && toLocalIsoDate(entry.created_at) !== dateFilter) return false;
      if (!q) return true;
      return (
        entry.summary.toLowerCase().includes(q) ||
        (entry.actor_email || '').toLowerCase().includes(q) ||
        (entry.entity_type || '').toLowerCase().includes(q) ||
        (entry.entity_id || '').toLowerCase().includes(q)
      );
    });
  }, [auditLogs, searchQuery, actionFilter, entityFilter, dateFilter]);

  const stats = useMemo(() => {
    let creates = 0;
    let updates = 0;
    let deletes = 0;
    let invites = 0;
    let roles = 0;
    let security = 0;

    // Group chronological counts across up to 8 active date buckets for real KPI sparklines
    const dayMap = new Map<
      string,
      { total: number; creates: number; updates: number; deletesSec: number }
    >();

    auditLogs.forEach((l) => {
      const iso = toLocalIsoDate(l.created_at) || 'unknown';
      const bucket = dayMap.get(iso) || { total: 0, creates: 0, updates: 0, deletesSec: 0 };
      bucket.total += 1;

      if (l.action === 'INSERT') {
        creates += 1;
        bucket.creates += 1;
      } else if (l.action === 'UPDATE') {
        updates += 1;
        bucket.updates += 1;
      } else if (l.action === 'DELETE') {
        deletes += 1;
        bucket.deletesSec += 1;
      } else {
        bucket.deletesSec += 1;
        if (l.action === 'INVITE') invites += 1;
        else if (l.action === 'ROLE_CHANGE') roles += 1;
        else security += 1;
      }
      dayMap.set(iso, bucket);
    });

    const sortedDays = Array.from(dayMap.entries())
      .filter(([k]) => k !== 'unknown')
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-8)
      .map(([, v]) => v);

    const actionMix = (
      [
        { key: 'INSERT', name: 'Created', value: creates, color: ACTION_META.INSERT.color },
        { key: 'UPDATE', name: 'Updated', value: updates, color: ACTION_META.UPDATE.color },
        { key: 'DELETE', name: 'Deleted', value: deletes, color: ACTION_META.DELETE.color },
        { key: 'INVITE', name: 'Invited', value: invites, color: ACTION_META.INVITE.color },
        {
          key: 'ROLE_CHANGE',
          name: 'Role Change',
          value: roles,
          color: ACTION_META.ROLE_CHANGE.color,
        },
        { key: 'SECURITY', name: 'Security', value: security, color: ACTION_META.SECURITY.color },
      ] as Array<{ key: AuditLogAction; name: string; value: number; color: string }>
    ).filter((d) => d.value > 0);

    return {
      total: auditLogs.length,
      creates,
      updates,
      deletes,
      securityOther: invites + roles + security,
      actionMix,
      sparkTotal: sortedDays.map((d) => d.total),
      sparkCreates: sortedDays.map((d) => d.creates),
      sparkUpdates: sortedDays.map((d) => d.updates),
      sparkDeletesSec: sortedDays.map((d) => d.deletesSec),
    };
  }, [auditLogs]);

  // Combined live timeline: real-time session events first + latest persisted audit logs
  const timelineItems = useMemo(() => {
    const items: Array<{
      id: string;
      isLive: boolean;
      action?: AuditLogAction;
      title: string;
      subtitle: string;
      actorLabel: string;
      actorPhoto?: string | null;
      entityLabel: string;
      createdAt: string;
      entry?: AuditLogEntry;
    }> = [];

    liveEvents.slice(0, 10).forEach((ev) => {
      const mappedAction: AuditLogAction =
        ev.eventType === 'INSERT'
          ? 'INSERT'
          : ev.eventType === 'UPDATE'
          ? 'UPDATE'
          : ev.eventType === 'DELETE'
          ? 'DELETE'
          : 'SECURITY';
      items.push({
        id: ev.id,
        isLive: true,
        action: mappedAction,
        title: ev.title,
        subtitle: ev.detail,
        actorLabel: ev.memberName || 'Realtime Channel',
        actorPhoto: ev.memberPhoto,
        entityLabel: ev.table,
        createdAt: ev.createdAt,
      });
    });

    auditLogs.slice(0, 12).forEach((entry) => {
      items.push({
        id: `log-${entry.id}`,
        isLive: false,
        action: entry.action,
        title: ACTION_META[entry.action]?.label || entry.action,
        subtitle: entry.summary,
        actorLabel: entry.actor_email || 'System',
        entityLabel: entry.entity_type,
        createdAt: entry.created_at,
        entry,
      });
    });

    return items
      .filter((i) => Boolean(i.createdAt))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 14);
  }, [liveEvents, auditLogs]);

  const anyPulse = Math.max(
    pulsedKeys.pulse,
    pulsedKeys.collected,
    pulsedKeys.members,
    pulsedKeys.bank,
    pulsedKeys.expenses,
    pulsedKeys.projects,
    pulsedKeys.notices
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshAuditLogs();
    setTimeout(() => setRefreshing(false), 300);
  };

  return (
    <PageTransition className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#2A2F3A]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#EDEFF3] flex items-center gap-2.5">
            <ShieldAlert className="w-6 h-6 text-[#D6AC62]" />
            <span>Immutable Audit Log</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#9AA4B2] mt-0.5">
            Read-only tamper-evident record of member, payment, treasury, project, and role changes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <InteractiveButton
            variant="secondary"
            size="sm"
            loading={refreshing}
            onClick={handleRefresh}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </InteractiveButton>
        </div>
      </div>

      {/* HERO: 12-Week Audit Activity Heatmap */}
      <AuditActivityHeatmap
        logs={auditLogs}
        activeDate={dateFilter}
        pulseStamp={anyPulse}
        onSelectDate={(iso) => setDateFilter(iso)}
      />

      {/* Animated KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <KpiSparkCard
          label="Total Logged Events"
          value={stats.total}
          formatter={(v) => String(Math.round(v))}
          sublabel={isLiveSupabaseSynced ? 'Up to 200 latest entries' : 'Local session log'}
          sparkData={stats.sparkTotal}
          sparkColor="#5B8DEF"
          delay={0.04}
          pulseStamp={anyPulse}
        />
        <KpiSparkCard
          label="Records Created"
          value={stats.creates}
          formatter={(v) => String(Math.round(v))}
          sublabel="INSERT actions"
          sparkData={stats.sparkCreates}
          sparkColor="#3FB984"
          delay={0.08}
          pulseStamp={anyPulse}
        />
        <KpiSparkCard
          label="Edits & Updates"
          value={stats.updates}
          formatter={(v) => String(Math.round(v))}
          sublabel="UPDATE modifications"
          sparkData={stats.sparkUpdates}
          sparkColor="#D6AC62"
          delay={0.12}
          pulseStamp={anyPulse}
        />
        <KpiSparkCard
          label="Deletions & Security"
          value={stats.deletes + stats.securityOther}
          formatter={(v) => String(Math.round(v))}
          sublabel={`${stats.deletes} delete · ${stats.securityOther} role/invite`}
          sparkData={stats.sparkDeletesSec}
          sparkColor="#F06A6A"
          positiveIsGood={false}
          delay={0.16}
          pulseStamp={anyPulse}
        />
      </section>

      {/* Interactive Breakdown Donut + Live Audit Timeline */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-5 min-w-0">
          <ChartFrame
            title="Action Breakdown"
            subtitle="Distribution of audit operations (click slice to filter)"
            legend={stats.actionMix.map((d) => ({
              key: d.key,
              label: `${d.name} (${d.value})`,
              color: d.color,
            }))}
            empty={stats.actionMix.length === 0}
            delay={0.14}
            pulseStamp={anyPulse}
          >
            {(isFs) => (
              <div className={`relative w-full ${isFs ? 'h-[360px]' : 'h-[260px]'}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.actionMix}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={isFs ? 88 : 66}
                      outerRadius={isFs ? 128 : 96}
                      paddingAngle={3}
                      stroke="none"
                      animationDuration={750}
                      onClick={(slice: any) => {
                        const key = slice?.key as AuditLogAction | undefined;
                        if (!key) return;
                        setActionFilter((prev) => (prev === key ? 'all' : key));
                      }}
                      className="cursor-pointer outline-hidden"
                    >
                      {stats.actionMix.map((entry) => (
                        <Cell
                          key={entry.key}
                          fill={entry.color}
                          fillOpacity={
                            actionFilter === 'all' || actionFilter === entry.key ? 1 : 0.28
                          }
                        />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0].payload as {
                          name: string;
                          value: number;
                          color: string;
                        };
                        const pct =
                          stats.total > 0 ? Math.round((item.value / stats.total) * 100) : 0;
                        return (
                          <div className="rounded-xl bg-[#121419] border border-[#2A2F3A] px-3 py-2 text-[12px] text-[#EDEFF3] tabular-nums">
                            <div className="flex items-center gap-2 font-semibold">
                              <span
                                className="w-2.5 h-2.5 rounded-[3px]"
                                style={{ backgroundColor: item.color }}
                              />
                              <span>{item.name}</span>
                            </div>
                            <div className="text-[#9AA4B2] mt-0.5">
                              {item.value} events ({pct}%)
                            </div>
                          </div>
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>

                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] uppercase tracking-wider text-[#9AA4B2]">
                    {actionFilter === 'all' ? 'Events' : ACTION_META[actionFilter].label}
                  </span>
                  <span className="text-2xl font-bold text-[#EDEFF3] tabular-nums mt-0.5">
                    {actionFilter === 'all'
                      ? stats.total
                      : stats.actionMix.find((d) => d.key === actionFilter)?.value || 0}
                  </span>
                </div>
              </div>
            )}
          </ChartFrame>
        </div>

        <SpotCard
          delay={0.18}
          pulseStamp={anyPulse}
          className="xl:col-span-7 flex flex-col p-4 sm:p-5 min-w-0"
        >
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#2A2F3A]">
            <div className="flex items-center gap-2 min-w-0">
              <Activity className="w-4 h-4 text-[#3DD6C6] shrink-0" />
              <div className="min-w-0">
                <h3 className="text-[15px] font-semibold text-[#EDEFF3] truncate">
                  Live Activity Timeline
                </h3>
                <p className="text-[12px] text-[#9AA4B2] truncate">
                  Streaming realtime channel events &amp; latest persisted audit entries
                </p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border shrink-0 ${
                status === 'live'
                  ? 'bg-[#3FB984]/12 text-[#3FB984] border-[#3FB984]/30'
                  : status === 'reconnecting'
                  ? 'bg-[#E5A84B]/12 text-[#E5A84B] border-[#E5A84B]/30'
                  : 'bg-[#1F232C] text-[#9AA4B2] border-[#2A2F3A]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  status === 'live'
                    ? 'bg-[#3FB984]'
                    : status === 'reconnecting'
                    ? 'bg-[#E5A84B]'
                    : 'bg-[#9AA4B2]'
                }`}
              />
              {status === 'live' ? 'Live' : status === 'reconnecting' ? 'Syncing' : 'Standby'}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[300px] mt-3 pr-1">
            {timelineItems.length === 0 ? (
              <div className="py-12 text-center text-[13px] text-[#9AA4B2]">
                <ShieldAlert className="w-6 h-6 mx-auto mb-2 opacity-50" />
                No audit events or live updates captured yet.
              </div>
            ) : (
              <div className="relative pl-5 space-y-3 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-[#2A2F3A]">
                {timelineItems.map((item) => {
                  const meta = item.action ? ACTION_META[item.action] : ACTION_META.SECURITY;
                  return (
                    <div key={item.id} className="relative flex items-start gap-3">
                      <span
                        className={`absolute -left-5 top-2.5 w-2.5 h-2.5 rounded-full ring-4 ring-[#171A21] ${
                          item.isLive ? 'bg-[#3DD6C6]' : meta.dot
                        }`}
                      />
                      <MemberAvatar
                        name={item.actorLabel}
                        src={item.actorPhoto}
                        size="xs"
                        className="mt-0.5"
                      />
                      <div className="flex-1 min-w-0 rounded-xl bg-[#121419]/75 border border-[#2A2F3A] px-3 py-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase border ${
                                item.isLive
                                  ? 'bg-[#3DD6C6]/12 text-[#3DD6C6] border-[#3DD6C6]/30'
                                  : meta.badge
                              }`}
                            >
                              {item.isLive ? 'Live' : meta.label}
                            </span>
                            <span className="font-mono text-[11px] text-[#9AA4B2] truncate">
                              {item.entityLabel}
                            </span>
                          </div>
                          <span className="text-[11px] text-[#9AA4B2] tabular-nums whitespace-nowrap shrink-0">
                            {formatRelativeTime(item.createdAt)}
                          </span>
                        </div>

                        <p className="text-[13px] text-[#EDEFF3] mt-1 leading-snug break-words">
                          {item.subtitle}
                        </p>

                        <div className="flex items-center justify-between gap-2 mt-1.5">
                          <span className="text-[11px] text-[#9AA4B2] truncate">
                            {item.actorLabel}
                          </span>
                          {item.entry && (
                            <button
                              type="button"
                              onClick={() => setSelectedEntry(item.entry || null)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7CA7FF] hover:underline cursor-pointer shrink-0"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Inspect</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </SpotCard>
      </section>

      {/* Filters */}
      <SpotCard delay={0.2} className="p-4 flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#9AA4B2] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search summary, actor email, table, or record ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#121419] border border-[#2A2F3A] rounded-xl text-[#EDEFF3] placeholder:text-[#9AA4B2]/70 focus:outline-hidden focus:ring-2 focus:ring-[#5B8DEF]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter(null)}
              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium rounded-xl border border-[#D6AC62]/45 bg-[#D6AC62]/15 text-[#D6AC62] hover:bg-[#D6AC62]/25 cursor-pointer"
            >
              <span>Date: {dateFilter}</span>
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value as 'all' | AuditLogAction)}
            className="px-3 py-2 text-xs font-semibold bg-[#121419] border border-[#2A2F3A] rounded-xl text-[#EDEFF3] focus:outline-hidden cursor-pointer"
          >
            <option value="all">All Actions</option>
            <option value="INSERT">Created</option>
            <option value="UPDATE">Updated</option>
            <option value="DELETE">Deleted</option>
            <option value="INVITE">Invited</option>
            <option value="ROLE_CHANGE">Role Change</option>
            <option value="SECURITY">Security</option>
          </select>

          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="px-3 py-2 text-xs font-semibold bg-[#121419] border border-[#2A2F3A] rounded-xl text-[#EDEFF3] focus:outline-hidden cursor-pointer"
          >
            <option value="all">All Entities</option>
            {entityTypes.map((et) => (
              <option key={et} value={et}>
                {et}
              </option>
            ))}
          </select>
        </div>
      </SpotCard>

      {/* Detailed Audit Log Table */}
      <SpotCard delay={0.24} className="overflow-hidden">
        {filteredLogs.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <ShieldAlert className="w-8 h-8 mx-auto text-[#9AA4B2] opacity-60" />
            <p className="text-sm font-semibold text-[#EDEFF3]">
              No audit log entries recorded yet
            </p>
            <p className="text-xs text-[#9AA4B2] max-w-md mx-auto">
              Run the latest security hardening SQL migration in Supabase to enable automatic
              database-level audit triggers across members, dues, bank ledger, expenses, projects,
              and role changes.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[#121419] text-[#9AA4B2] border-b border-[#2A2F3A]">
                <tr>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Timestamp</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Action</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Entity</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Actor</th>
                  <th className="py-3 px-4 font-semibold">Summary</th>
                  <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2A2F3A]">
                {filteredLogs.map((entry) => {
                  const meta = ACTION_META[entry.action] || ACTION_META.SECURITY;
                  const Icon = meta.icon;
                  return (
                    <tr
                      key={entry.id}
                      className="h-12 hover:bg-[#1F232C] transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-[11px] text-[#9AA4B2] whitespace-nowrap">
                        {formatDate(entry.created_at)}{' '}
                        <span className="opacity-70">
                          {new Date(entry.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wide ${meta.badge}`}
                        >
                          <Icon className="w-3 h-3" />
                          <span>{meta.label}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#EDEFF3] whitespace-nowrap">
                        {entry.entity_type}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <MemberAvatar name={entry.actor_email || 'System'} size="xs" />
                          <div>
                            <div className="text-[11px] font-medium text-[#EDEFF3]">
                              {entry.actor_email || 'System'}
                            </div>
                            <div className="text-[10px] uppercase text-[#9AA4B2]">
                              {entry.actor_role || 'system'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#EDEFF3] max-w-sm truncate">
                        {entry.summary}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedEntry(entry)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#7CA7FF] hover:bg-[#5B8DEF]/15 rounded-lg cursor-pointer transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SpotCard>

      {/* Inspection Modal */}
      <Modal
        isOpen={Boolean(selectedEntry)}
        onClose={() => setSelectedEntry(null)}
        title="Audit Event Details"
        subtitle={selectedEntry ? `${selectedEntry.action} · ${selectedEntry.entity_type}` : ''}
        icon={<ShieldAlert className="w-4 h-4" />}
        maxWidthClass="max-w-2xl"
      >
        {selectedEntry && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#121419] border border-[#2A2F3A]">
              <div>
                <div className="text-[10px] uppercase text-[#9AA4B2]">Actor</div>
                <div className="font-semibold text-[#EDEFF3]">
                  {selectedEntry.actor_email || 'System'} ({selectedEntry.actor_role || 'system'})
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-[#9AA4B2]">Timestamp</div>
                <div className="font-mono text-[#EDEFF3]">{selectedEntry.created_at}</div>
              </div>
              <div className="sm:col-span-2">
                <div className="text-[10px] uppercase text-[#9AA4B2]">Summary</div>
                <div className="font-medium text-[#EDEFF3]">{selectedEntry.summary}</div>
              </div>
            </div>

            {selectedEntry.old_values && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-[#F06A6A]">
                  Previous Snapshot (Before)
                </div>
                <pre className="p-3 rounded-xl bg-[#0E1014] text-[#EDEFF3] font-mono text-[11px] overflow-x-auto max-h-56 border border-[#2A2F3A]">
                  {JSON.stringify(selectedEntry.old_values, null, 2)}
                </pre>
              </div>
            )}

            {selectedEntry.new_values && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-[#3FB984]">
                  Updated Snapshot (After)
                </div>
                <pre className="p-3 rounded-xl bg-[#0E1014] text-[#EDEFF3] font-mono text-[11px] overflow-x-auto max-h-56 border border-[#2A2F3A]">
                  {JSON.stringify(selectedEntry.new_values, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </Modal>
    </PageTransition>
  );
};
