import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  Eye,
  Filter,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Tag,
  Users,
  Building2,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';
import { TablePagination, usePagination } from './TablePagination';

type AlertStatus = 'new' | 'viewed' | 'resolved';

interface HomeCareAlert {
  id: string;
  title: string;
  notes: string;
  clientId: string;
  clientName: string;
  branch: string;
  tag: string;
  date: string;
  severity: 'high' | 'medium' | 'normal';
  status: AlertStatus;
  reason: string;
  nextAction: string;
}

export const AlertCenterView: React.FC = () => {
  const { organization, patients } = useHealthcare();

  const [alerts, setAlerts] = useState<HomeCareAlert[]>([]);
  const [branches, setBranches] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [sourceErrors, setSourceErrors] = useState<string[]>([]);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);

  // Filters
  const [selectedBranch, setSelectedBranch] = useState('All Branches');
  const [selectedClient, setSelectedClient] = useState('All Clients');
  const [selectedTag, setSelectedTag] = useState('All Tags');
  const [activeStatus, setActiveStatus] = useState<AlertStatus>('new');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'any'>('all');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const loadAlertCenterData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [branchesRes, incidentsRes, infectionsRes, ordersRes, messagesRes, statusesRes] =
        await Promise.allSettled([
          api.getAgencyBranches(),
          api.getIncidentLogs(),
          api.getInfectionLogs(),
          api.getOrders(),
          api.getMessages(),
          (api as any).getHomeCareAlertStatuses ? (api as any).getHomeCareAlertStatuses() : Promise.resolve([]),
        ]);

      const results = [branchesRes, incidentsRes, infectionsRes, ordersRes, messagesRes, statusesRes];
      const sourceNames = ['Branches', 'Incident logs', 'Infection logs', 'Orders', 'Messages', 'Alert statuses'];
      setSourceErrors(results.flatMap((result, index) => result.status === 'rejected' ? [sourceNames[index]] : []));
      const savedStatuses = statusesRes.status === 'fulfilled'
        ? new Map<string, AlertStatus>((statusesRes.value as any[]).map((item: any) => [item.alertId, item.status]))
        : new Map<string, AlertStatus>();

      // Branches
      const branchSet = new Set<string>();
      if (organization?.name) branchSet.add(organization.name);
      if (branchesRes.status === 'fulfilled' && Array.isArray(branchesRes.value?.branches)) {
        branchesRes.value.branches.forEach((b: any) => {
          if (b.isActive && b.name) branchSet.add(b.name);
        });
      }
      patients.forEach((p) => {
        if (p.branch) branchSet.add(p.branch);
      });
      setBranches(Array.from(branchSet).sort());

      // Build live alerts from database records
      const defaultBranch = organization?.name || 'Standard Home Care';
      const liveAlerts: HomeCareAlert[] = [];

      if (incidentsRes.status === 'fulfilled' && Array.isArray(incidentsRes.value)) {
        incidentsRes.value.forEach((inc: any) => {
          const pat = patients.find((p) => String(p.id) === String(inc.patientId) || p.mrn === inc.mrn);
          liveAlerts.push({
            id: `inc-${inc.id}`,
            title: `Incident Alert: ${inc.incidentType || 'Clinical Safety Incident'}`,
            notes: inc.narrative || inc.actionTaken || 'Incident logged for clinical review.',
            clientId: String(inc.patientId || ''),
            clientName: inc.patientName || (pat ? `${pat.lastName}, ${pat.firstName}` : 'Client'),
            branch: pat?.branch || inc.branch || defaultBranch,
            tag: 'Incident',
            date: String(inc.incidentDate || '').slice(0, 10),
            severity: 'high',
            status: String(inc.status).toLowerCase() === 'resolved' ? 'resolved' : (savedStatuses.get(`inc-${inc.id}`) || 'new'),
            reason: 'Incident report requires review.',
            nextAction: 'Review incident details and follow-up actions.',
          });
        });
      }

      if (infectionsRes.status === 'fulfilled' && Array.isArray(infectionsRes.value)) {
        infectionsRes.value.forEach((inf: any) => {
          const pat = patients.find((p) => String(p.id) === String(inf.patientId) || p.mrn === inf.mrn);
          liveAlerts.push({
            id: `inf-${inf.id}`,
            title: `Infection Surveillance: ${inf.infectionType || inf.infectionSite || 'Infection'}`,
            notes: inf.surveillanceNotes || inf.treatment || 'Infection control surveillance alert.',
            clientId: String(inf.patientId || ''),
            clientName: inf.patientName || (pat ? `${pat.lastName}, ${pat.firstName}` : 'Client'),
            branch: pat?.branch || defaultBranch,
            tag: 'Infection',
            date: String(inf.dateOfInfection || '').slice(0, 10),
            severity: 'high',
            status: inf.resolved ? 'resolved' : (savedStatuses.get(`inf-${inf.id}`) || 'new'),
            reason: 'Infection surveillance is still open.',
            nextAction: 'Review surveillance notes and resolution status.',
          });
        });
      }

      if (ordersRes.status === 'fulfilled' && Array.isArray(ordersRes.value)) {
        ordersRes.value.filter((ord: any) => !ord.physicianSignatureReceived && String(ord.status || '').toLowerCase() === 'created').forEach((ord: any) => {
          const pat = patients.find((p) => String(p.id) === String(ord.patientId) || p.mrn === ord.patientId);
          liveAlerts.push({
            id: `ord-${ord.id}`,
            title: `Order Alert: ${ord.summaryTitle || ord.orderType || 'Physician Order'}`,
            notes: ord.orderContent || `Order awaiting physician signature — ${ord.attendingPhysician || ''}`,
            clientId: String(ord.patientId || ''),
            clientName: ord.patientName || (pat ? `${pat.lastName}, ${pat.firstName}` : 'Client'),
            branch: pat?.branch || defaultBranch,
            tag: 'Order',
            date: String(ord.date || '').slice(0, 10),
            severity: 'medium',
            status: savedStatuses.get(`ord-${ord.id}`) || 'new',
            reason: 'Physician signature has not been received.',
            nextAction: 'Follow up with the physician for signature.',
          });
        });
      }

      if (messagesRes.status === 'fulfilled' && Array.isArray(messagesRes.value)) {
        messagesRes.value
          .filter((m: any) => String(m.priority).toLowerCase() === 'urgent' || !m.isRead)
          .forEach((msg: any) => {
            liveAlerts.push({
              id: `msg-${msg.id}`,
              title: `Care Team Message: ${msg.subject || 'Urgent Notification'}`,
              notes: msg.snippet || msg.body || '',
              clientId: String(msg.regardingPatientId || ''),
              clientName: msg.patientName || 'Care Team',
              branch: defaultBranch,
              tag: 'Message',
              date: String(msg.createdAt || '').slice(0, 10),
              severity: String(msg.priority).toLowerCase() === 'urgent' ? 'high' : 'normal',
              status: savedStatuses.get(`msg-${msg.id}`) || (msg.isRead ? 'viewed' : 'new'),
              reason: String(msg.priority).toLowerCase() === 'urgent' ? 'Marked urgent by the sender.' : 'Message has not been read.',
              nextAction: 'Read the message and follow up if needed.',
            });
          });
      }

      setAlerts(liveAlerts);
      setTags(Array.from(new Set(liveAlerts.map((alert) => alert.tag))).sort());
      setLastRefreshed(new Date());
    } catch (err) {
      console.error('Failed to load Alert Center data:', err);
      showToast('Could not load alerts from database.');
    } finally {
      setIsLoading(false);
    }
  }, [organization?.name, patients]);

  useEffect(() => {
    void loadAlertCenterData();
  }, [loadAlertCenterData]);

  useEffect(() => {
    const timer = window.setInterval(() => void loadAlertCenterData(), 60_000);
    return () => window.clearInterval(timer);
  }, [loadAlertCenterData]);

  const handleClearFilters = () => {
    setSelectedBranch('All Branches');
    setSelectedClient('All Clients');
    setSelectedTag('All Tags');
    setStartDate('');
    setEndDate('');
    showToast('Filters cleared.');
  };

  const handleUpdateAlertStatus = async (id: string, nextStatus: AlertStatus) => {
    try {
      if ((api as any).updateHomeCareAlertStatus) {
        await (api as any).updateHomeCareAlertStatus(id, nextStatus);
      }
      setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, status: nextStatus } : a)));
      showToast(`Alert marked as ${nextStatus}.`);
    } catch {
      showToast('Could not save alert status. Please try again.');
    }
  };

  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      if (a.status !== activeStatus) return false;

      const checks: boolean[] = [];
      if (selectedBranch !== 'All Branches') checks.push(a.branch === selectedBranch);
      if (selectedClient !== 'All Clients') {
        checks.push(a.clientId === selectedClient || a.clientName === selectedClient);
      }
      if (selectedTag !== 'All Tags') {
        checks.push(a.tag.toLowerCase() === selectedTag.toLowerCase());
      }
      if (startDate) checks.push(Boolean(a.date && a.date >= startDate));
      if (endDate) checks.push(Boolean(a.date && a.date <= endDate));

      if (checks.length === 0) return true;
      return filterMode === 'all' ? checks.every(Boolean) : checks.some(Boolean);
    });
  }, [alerts, activeStatus, selectedBranch, selectedClient, selectedTag, startDate, endDate, filterMode]);

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedAlerts,
  } = usePagination(filteredAlerts, 10);

  const statusCounts = useMemo(() => {
    return {
      new: alerts.filter((a) => a.status === 'new').length,
      viewed: alerts.filter((a) => a.status === 'viewed').length,
      resolved: alerts.filter((a) => a.status === 'resolved').length,
    };
  }, [alerts]);

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-600 px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-pearl-200/90 bg-white/95 p-5 shadow-xs backdrop-blur-md dark:border-charcoal-700/80 dark:bg-charcoal-850/95">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <Bell size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              Alert Center
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Review actionable clinical and care-team items. Refreshes automatically every minute.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleClearFilters}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-rose-300 hover:text-rose-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Clear</span>
          </button>
          <button
            type="button"
            onClick={() => void loadAlertCenterData()}
            disabled={isLoading}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>{lastRefreshed ? `Last refreshed ${lastRefreshed.toLocaleTimeString()}` : 'Waiting for first refresh…'}</span>
        {sourceErrors.length > 0 && <span className="font-semibold text-amber-700 dark:text-amber-300">Some data could not be loaded: {sourceErrors.join(', ')}.</span>}
      </div>

      {/* Filters Panel */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white/95 p-4 sm:p-5 shadow-xs backdrop-blur-md dark:border-charcoal-700/80 dark:bg-charcoal-850/95 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
            <Filter size={14} className="text-rose-600" />
            <span>Filters</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setFilterMode('any');
                showToast('Filtering by ANY selected condition.');
              }}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                filterMode === 'any'
                  ? 'border-rose-600 bg-rose-600 text-white shadow-xs'
                  : 'border-pearl-200 bg-pearl-50 text-slate-700 hover:border-rose-300 hover:text-rose-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200'
              }`}
            >
              Filter By Any
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterMode('all');
                showToast('Filtering by ALL selected conditions.');
              }}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                filterMode === 'all'
                  ? 'border-rose-600 bg-rose-600 text-white shadow-xs'
                  : 'border-pearl-200 bg-pearl-50 text-slate-700 hover:border-rose-300 hover:text-rose-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200'
              }`}
            >
              Filter By All
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Branches */}
          <div>
            <label className="mb-1 flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <Building2 size={12} className="text-rose-600" />
              <span>Branches</span>
            </label>
            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            >
              <option value="All Branches">All Branches</option>
              {branches.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          {/* Client */}
          <div>
            <label className="mb-1 flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <Users size={12} className="text-rose-600" />
              <span>Client</span>
            </label>
            <select
              value={selectedClient}
              onChange={(e) => setSelectedClient(e.target.value)}
              className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            >
              <option value="All Clients">All Clients</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.lastName}, {p.firstName} (MRN: #{p.mrn})
                </option>
              ))}
            </select>
          </div>

          {/* Tags */}
          <div>
            <label className="mb-1 flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <Tag size={12} className="text-rose-600" />
              <span>Tags</span>
            </label>
            <select
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value)}
              className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            >
              <option value="All Tags">All Tags</option>
              {tags.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          {/* Date Range */}
          <div>
            <label className="mb-1 flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <Calendar size={12} className="text-rose-600" />
              <span>From Date</span>
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <Calendar size={12} className="text-rose-600" />
              <span>To Date</span>
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            />
          </div>
        </div>
      </div>

      {/* Status Tabs + Table */}
      <div className="overflow-hidden rounded-2xl border border-pearl-200/90 bg-white/95 shadow-xs dark:border-charcoal-700/80 dark:bg-charcoal-850/95">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-pearl-200 px-4 py-3 dark:border-charcoal-700">
          <div className="flex items-center gap-2">
            {(['new', 'viewed', 'resolved'] as AlertStatus[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setActiveStatus(st)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-bold capitalize transition cursor-pointer ${
                  activeStatus === st
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-pearl-100 text-slate-700 hover:bg-pearl-200 dark:bg-charcoal-800 dark:text-slate-300'
                }`}
              >
                <span>{st}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${
                    activeStatus === st
                      ? 'bg-white/20 text-white'
                      : 'bg-white text-slate-600 dark:bg-charcoal-700 dark:text-slate-300'
                  }`}
                >
                  {statusCounts[st]}
                </span>
              </button>
            ))}
          </div>

          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Showing {filteredAlerts.length} {activeStatus} alert(s)
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[680px]">
            <thead>
              <tr className="border-b border-pearl-200 bg-pearl-100/70 text-[11px] font-black uppercase tracking-wider text-slate-600 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-300">
                <th className="py-3 px-4">Alert</th>
                <th className="py-3 px-4">Notes</th>
                <th className="py-3 px-4 text-right w-48">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pearl-100 dark:divide-charcoal-750">
              {filteredAlerts.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-16 text-center text-slate-400">
                    <ShieldAlert className="mx-auto h-8 w-8 text-slate-300 dark:text-charcoal-600 mb-2" />
                    No {activeStatus} alerts found matching the selected filters.
                  </td>
                </tr>
              ) : (
                paginatedAlerts.map((alert) => (
                  <tr key={alert.id} className="hover:bg-pearl-50/70 dark:hover:bg-charcoal-800/60 transition-colors">
                    <td className="py-3.5 px-4 align-top">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle
                          size={15}
                          className={`mt-0.5 shrink-0 ${
                            alert.severity === 'high'
                              ? 'text-rose-600'
                              : alert.severity === 'medium'
                              ? 'text-amber-500'
                              : 'text-slate-400'
                          }`}
                        />
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">{alert.title}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className={`rounded-full px-1.5 py-0.5 font-bold uppercase ${alert.severity === 'high' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300' : alert.severity === 'medium' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{alert.severity} priority</span>
                            <span>•</span>
                            <span className="font-semibold text-rose-700 dark:text-rose-300">{alert.clientName}</span>
                            <span>•</span>
                            <span>{alert.branch}</span>
                            {alert.date && (
                              <>
                                <span>•</span>
                                <span>{alert.date}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-slate-600 dark:text-slate-300 max-w-md">
                      <div className="font-semibold text-slate-800 dark:text-slate-100">{alert.reason}</div>
                      <div className="mt-1">{alert.notes}</div>
                      <div className="mt-2 text-[11px] font-semibold text-rose-700 dark:text-rose-300">Next: {alert.nextAction}</div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap space-x-1.5">
                      {alert.status !== 'viewed' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateAlertStatus(alert.id, 'viewed')}
                          className="inline-flex items-center gap-1 rounded-lg border border-pearl-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-rose-300 hover:text-rose-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
                        >
                          <Eye size={12} />
                          <span>Viewed</span>
                        </button>
                      )}
                      {alert.status !== 'resolved' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateAlertStatus(alert.id, 'resolved')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                        >
                          <CheckCircle2 size={12} />
                          <span>Resolve alert</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={page}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>
    </div>
  );
};
