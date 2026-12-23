import React, { useMemo, useState } from 'react';
import { useClubData } from '../../hooks/useClubData';
import { AuditLogAction, AuditLogEntry } from '../../types';
import { downloadCsv } from '../../utils/csvExport';
import { formatDate } from '../../utils/formatters';
import { MetricCard } from '../../components/MetricCard';
import { PageTransition } from '../../components/ui/MotionPrimitives';
import { Modal } from '../../components/ui/Modal';
import {
  ShieldAlert,
  Search,
  Download,
  RefreshCw,
  FilePlus2,
  FilePenLine,
  Trash2,
  MailPlus,
  KeyRound,
  Eye,
  Database,
} from 'lucide-react';

const ACTION_META: Record<
  AuditLogAction,
  { label: string; badge: string; icon: React.ComponentType<{ className?: string }> }
> = {
  INSERT: {
    label: 'Created',
    badge: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
    icon: FilePlus2,
  },
  UPDATE: {
    label: 'Updated',
    badge: 'bg-[#1D4ED8]/12 text-[#1D4ED8] dark:text-[#60A5FA] border-[#1D4ED8]/30 dark:border-[#60A5FA]/35',
    icon: FilePenLine,
  },
  DELETE: {
    label: 'Deleted',
    badge: 'bg-rose-500/12 text-rose-700 dark:text-rose-400 border-rose-500/30',
    icon: Trash2,
  },
  INVITE: {
    label: 'Invited',
    badge: 'bg-[#D6AC62]/15 text-[#92600A] dark:text-[#F0C56E] border-[#D6AC62]/35',
    icon: MailPlus,
  },
  ROLE_CHANGE: {
    label: 'Role Change',
    badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35',
    icon: KeyRound,
  },
  SECURITY: {
    label: 'Security',
    badge: 'bg-sky-500/12 text-sky-700 dark:text-sky-400 border-sky-500/30',
    icon: ShieldAlert,
  },
};

export const AdminAuditLogs: React.FC = () => {
  const { auditLogs, refreshAuditLogs, isLiveSupabaseSynced } = useClubData();

  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<'all' | AuditLogAction>('all');
  const [entityFilter, setEntityFilter] = useState<string>('all');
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
      if (!q) return true;
      return (
        entry.summary.toLowerCase().includes(q) ||
        (entry.actor_email || '').toLowerCase().includes(q) ||
        (entry.entity_type || '').toLowerCase().includes(q) ||
        (entry.entity_id || '').toLowerCase().includes(q)
      );
    });
  }, [auditLogs, searchQuery, actionFilter, entityFilter]);

  const stats = useMemo(() => {
    let creates = 0;
    let updates = 0;
    let deletes = 0;
    let security = 0;
    auditLogs.forEach((l) => {
      if (l.action === 'INSERT') creates += 1;
      else if (l.action === 'UPDATE') updates += 1;
      else if (l.action === 'DELETE') deletes += 1;
      else security += 1;
    });
    return { total: auditLogs.length, creates, updates, deletes, security };
  }, [auditLogs]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshAuditLogs();
    setTimeout(() => setRefreshing(false), 300);
  };

  const handleExportCsv = () => {
    downloadCsv(
      `Bondhon_2017_Audit_Logs_${new Date().toISOString().substring(0, 10)}.csv`,
      ['Timestamp', 'Action', 'Entity Type', 'Entity ID', 'Actor Email', 'Actor Role', 'Summary'],
      filteredLogs.map((l) => [
        l.created_at,
        l.action,
        l.entity_type,
        l.entity_id || '',
        l.actor_email || 'system',
        l.actor_role || 'system',
        l.summary,
      ])
    );
  };

  return (
    <PageTransition className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#DFE6F0] dark:border-[#233452]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F1B2E] dark:text-slate-100 flex items-center gap-2.5">
            <ShieldAlert className="w-6 h-6 text-[#D6AC62]" />
            <span>Immutable Audit Log</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#4E5E78] dark:text-slate-400 mt-0.5">
            Read-only tamper-evident record of member, payment, treasury, project, and role changes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F1B2E] dark:text-slate-200 bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] hover:bg-[#EFF3F9] dark:hover:bg-[#17243C] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredLogs.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-xl shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <MetricCard
          label="Total Logged Events"
          value={String(stats.total)}
          subLabel={isLiveSupabaseSynced ? 'Up to 200 latest entries' : 'Local session log'}
          icon={Database}
          accent="navy"
        />
        <MetricCard
          label="Records Created"
          value={String(stats.creates)}
          subLabel="INSERT actions"
          icon={FilePlus2}
          accent="sapphire"
        />
        <MetricCard
          label="Edits & Updates"
          value={String(stats.updates)}
          subLabel="UPDATE modifications"
          icon={FilePenLine}
          accent="gold"
        />
        <MetricCard
          label="Deletions & Security"
          value={String(stats.deletes + stats.security)}
          subLabel={`${stats.deletes} delete · ${stats.security} role/invite`}
          icon={ShieldAlert}
          accent="rose"
        />
      </div>

      {/* Filters */}
      <div className="surface-card rounded-2xl p-4 flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#4E5E78] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search summary, actor email, table, or record ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value as 'all' | AuditLogAction)}
            className="px-3 py-2 text-xs font-semibold bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden cursor-pointer"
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
            className="px-3 py-2 text-xs font-semibold bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden cursor-pointer"
          >
            <option value="all">All Entities</option>
            {entityTypes.map((et) => (
              <option key={et} value={et}>
                {et}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Log Table */}
      <div className="surface-card rounded-2xl overflow-hidden">
        {filteredLogs.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <ShieldAlert className="w-8 h-8 mx-auto text-[#4E5E78] opacity-60" />
            <p className="text-sm font-semibold text-[#0F1B2E] dark:text-slate-200">
              No audit log entries recorded yet
            </p>
            <p className="text-xs text-[#4E5E78] dark:text-slate-400 max-w-md mx-auto">
              Run the latest security hardening SQL migration in Supabase to enable automatic database-level audit triggers across members, dues, bank ledger, expenses, projects, and role changes.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#EFF3F9] dark:bg-[#17243C] text-[#4E5E78] dark:text-slate-300 border-b border-[#DFE6F0] dark:border-[#233452]">
                <tr>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Timestamp</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Action</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Entity</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Actor</th>
                  <th className="py-3 px-4 font-semibold">Summary</th>
                  <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFE6F0] dark:divide-[#233452]">
                {filteredLogs.map((entry) => {
                  const meta = ACTION_META[entry.action] || ACTION_META.SECURITY;
                  const Icon = meta.icon;
                  return (
                    <tr
                      key={entry.id}
                      className="hover:bg-[#EFF3F9]/60 dark:hover:bg-[#17243C]/45 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-[11px] text-[#4E5E78] dark:text-slate-400 whitespace-nowrap">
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
                      <td className="py-3 px-4 font-mono text-[11px] text-[#0F1B2E] dark:text-slate-200 whitespace-nowrap">
                        {entry.entity_type}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-[11px] font-medium text-[#0F1B2E] dark:text-slate-200">
                          {entry.actor_email || 'System'}
                        </div>
                        <div className="text-[10px] uppercase text-[#4E5E78] dark:text-slate-400">
                          {entry.actor_role || 'system'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#0F1B2E] dark:text-slate-200 max-w-sm truncate">
                        {entry.summary}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedEntry(entry)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 rounded-lg cursor-pointer transition-colors"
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
      </div>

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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452]">
              <div>
                <div className="text-[10px] uppercase text-[#4E5E78] dark:text-slate-400">Actor</div>
                <div className="font-semibold text-[#0F1B2E] dark:text-slate-100">
                  {selectedEntry.actor_email || 'System'} ({selectedEntry.actor_role || 'system'})
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-[#4E5E78] dark:text-slate-400">Timestamp</div>
                <div className="font-mono text-[#0F1B2E] dark:text-slate-100">
                  {selectedEntry.created_at}
                </div>
              </div>
              <div className="sm:col-span-2">
                <div className="text-[10px] uppercase text-[#4E5E78] dark:text-slate-400">Summary</div>
                <div className="font-medium text-[#0F1B2E] dark:text-slate-100">
                  {selectedEntry.summary}
                </div>
              </div>
            </div>

            {selectedEntry.old_values && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                  Previous Snapshot (Before)
                </div>
                <pre className="p-3 rounded-xl bg-[#0C1528] text-slate-200 font-mono text-[11px] overflow-x-auto max-h-56 border border-[#233452]">
                  {JSON.stringify(selectedEntry.old_values, null, 2)}
                </pre>
              </div>
            )}

            {selectedEntry.new_values && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                  Updated Snapshot (After)
                </div>
                <pre className="p-3 rounded-xl bg-[#0C1528] text-slate-200 font-mono text-[11px] overflow-x-auto max-h-56 border border-[#233452]">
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
