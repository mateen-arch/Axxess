import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutGrid,
  RefreshCw,
  Search,
  Building2,
  Stethoscope,
  HeartHandshake,
  ShieldAlert,
  SlidersHorizontal,
  Users,
  Check,
  X,
  Lock,
  Activity,
} from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdmin } from '../context/AdminContext';
import { PanelKey, PanelManagementAgency, PanelSummaryItem } from '../types/admin';

const PANEL_META: Record<
  PanelKey,
  { label: string; shortLabel: string; description: string; icon: React.ComponentType<{ className?: string }>; tone: string }
> = {
  central: {
    label: 'Axxess Central',
    shortLabel: 'Central',
    description: 'Core administration, scheduling, billing/RCM, QA, and agency reporting.',
    icon: Building2,
    tone: 'text-sky-600 bg-sky-50 dark:bg-sky-950/40 dark:text-sky-300',
  },
  home_health: {
    label: 'Axxess Home Health',
    shortLabel: 'Home Health',
    description: 'OASIS clinical assessments, episodes, skilled visits, EVV, and orders.',
    icon: Stethoscope,
    tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
  home_care: {
    label: 'Axxess Home Care',
    shortLabel: 'Home Care',
    description: 'Personal care visits, caregiver scheduling, ADL/companion logs, and intake.',
    icon: HeartHandshake,
    tone: 'text-violet-600 bg-violet-50 dark:bg-violet-950/40 dark:text-violet-300',
  },
};

const PANEL_MODULES: Record<PanelKey, Array<{ key: string; label: string }>> = {
  central: [
    { key: 'dashboard', label: 'Executive Dashboard' },
    { key: 'scheduling', label: 'Master Scheduling' },
    { key: 'billing_rcm', label: 'Billing & RCM' },
    { key: 'compliance_qa', label: 'Compliance & QA' },
    { key: 'reports', label: 'Reports & Analytics' },
    { key: 'staff_branches', label: 'Staff & Branch Admin' },
  ],
  home_health: [
    { key: 'oasis_assessments', label: 'OASIS Assessments' },
    { key: 'episodes_care_plans', label: 'Episodes & Care Plans' },
    { key: 'clinical_visits_evv', label: 'Clinical Visits & EVV' },
    { key: 'orders_medications', label: 'Orders & Medications' },
  ],
  home_care: [
    { key: 'personal_care_visits', label: 'Personal Care Visits' },
    { key: 'caregiver_scheduling', label: 'Caregiver Scheduling' },
    { key: 'adl_companion_logs', label: 'ADL & Companion Logs' },
    { key: 'client_intake', label: 'Client Intake' },
  ],
};

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export const PanelManagementPage: React.FC = () => {
  const { showToast } = useAdmin();

  const [agencies, setAgencies] = useState<PanelManagementAgency[]>([]);
  const [summary, setSummary] = useState<PanelSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'all' | 'active' | 'disabled'>('all');
  const [selectedPanelFilter, setSelectedPanelFilter] = useState<'all' | PanelKey>('all');

  // Module Access Control Modal
  const [moduleAgency, setModuleAgency] = useState<PanelManagementAgency | null>(null);
  const [moduleDraft, setModuleDraft] = useState<Record<PanelKey, string[]>>({
    central: [],
    home_health: [],
    home_care: [],
  });
  const [savingModules, setSavingModules] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getPanelManagement();
      if (res.success) {
        setAgencies(res.agencies || []);
        setSummary(res.panel_summary || []);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to load panel management data', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredAgencies = useMemo(() => {
    const q = search.toLowerCase().trim();
    return agencies.filter((ag) => {
      if (viewMode === 'active') {
        if (ag.access_restricted || ag.effective_panels.length === 0) return false;
      } else if (viewMode === 'disabled') {
        const hasDisabledPanel = ag.effective_panels.length < 3 || ag.access_restricted;
        if (!hasDisabledPanel) return false;
      }
      if (selectedPanelFilter !== 'all') {
        if (viewMode === 'disabled') {
          if (ag.effective_panels.includes(selectedPanelFilter)) return false;
        } else {
          if (!ag.effective_panels.includes(selectedPanelFilter)) return false;
        }
      }
      if (!q) return true;
      return (
        (ag.display_name || ag.name).toLowerCase().includes(q) ||
        (ag.code || '').toLowerCase().includes(q) ||
        (ag.subscription.plan_name || '').toLowerCase().includes(q)
      );
    });
  }, [agencies, search, viewMode, selectedPanelFilter]);

  const handleTogglePanel = async (agency: PanelManagementAgency, panel: PanelKey) => {
    const currentlyEnabled = agency.configured_panels.includes(panel);
    const nextPanels: PanelKey[] = currentlyEnabled
      ? agency.configured_panels.filter((p) => p !== panel)
      : [...agency.configured_panels, panel];

    try {
      setTogglingKey(`${agency.id}:${panel}`);
      await adminApi.updateAgencyPanels(agency.id, nextPanels);
      showToast(
        `${PANEL_META[panel].label} ${currentlyEnabled ? 'disabled' : 'enabled'} for ${agency.display_name || agency.name}`,
        'success'
      );
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Unable to update panel access', 'error');
    } finally {
      setTogglingKey(null);
    }
  };

  const openModuleModal = (agency: PanelManagementAgency) => {
    setModuleAgency(agency);
    setModuleDraft({
      central: [...(agency.module_access.central || [])],
      home_health: [...(agency.module_access.home_health || [])],
      home_care: [...(agency.module_access.home_care || [])],
    });
  };

  const toggleModuleItem = (panel: PanelKey, moduleKey: string) => {
    setModuleDraft((prev) => {
      const current = prev[panel] || [];
      const exists = current.includes(moduleKey);
      return {
        ...prev,
        [panel]: exists ? current.filter((m) => m !== moduleKey) : [...current, moduleKey],
      };
    });
  };

  const setPanelAllModules = (panel: PanelKey, selectAll: boolean) => {
    setModuleDraft((prev) => ({
      ...prev,
      [panel]: selectAll ? PANEL_MODULES[panel].map((m) => m.key) : [],
    }));
  };

  const handleSaveModules = async () => {
    if (!moduleAgency) return;
    try {
      setSavingModules(true);
      await adminApi.updateAgencyModuleAccess(moduleAgency.id, moduleDraft);
      showToast(`Saved module access control for ${moduleAgency.display_name || moduleAgency.name}`, 'success');
      setModuleAgency(null);
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save module access control', 'error');
    } finally {
      setSavingModules(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-rose-700 text-white flex items-center justify-center shadow-md shadow-rose-500/20 shrink-0">
            <LayoutGrid className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Panel Management
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Control agency-wise access across Axxess Central, Home Health, and Home Care panels, modules, and usage.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200 sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Subscription Enforcement Banner */}
      <div className="flex items-center gap-3 rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <span>
          <strong>Subscription & Status Enforcement:</strong> Panel availability is governed by each agency&apos;s subscription plan. Suspended agencies or expired subscriptions automatically restrict panel access.
        </span>
      </div>

      {/* 3 Panel Summary & Usage Tracking Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {(['central', 'home_health', 'home_care'] as PanelKey[]).map((panelKey, idx) => {
          const meta = PANEL_META[panelKey];
          const Icon = meta.icon;
          const item = summary.find((s) => s.panel === panelKey) || {
            panel: panelKey,
            enabled_agencies: 0,
            disabled_agencies: 0,
            restricted_agencies: 0,
            active_users: 0,
          };
          const isSelected = selectedPanelFilter === panelKey;

          return (
            <button
              key={panelKey}
              type="button"
              onClick={() => setSelectedPanelFilter((prev) => (prev === panelKey ? 'all' : panelKey))}
              style={{ animationDelay: `${idx * 50}ms` }}
              className={`animate-slideUp text-left rounded-2xl border bg-white p-5 shadow-sm transition hover:shadow-md dark:bg-charcoal-800 ${
                isSelected
                  ? 'border-crimson-500 ring-2 ring-crimson-500/20'
                  : 'border-slate-200/80 dark:border-charcoal-700'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${meta.tone}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{meta.label}</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{meta.description}</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 dark:border-charcoal-700">
                <div>
                  <p className="text-[10px] font-semibold uppercase text-slate-400">Active</p>
                  <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                    {item.enabled_agencies}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-slate-400">Disabled</p>
                  <p className="text-base font-bold text-slate-700 dark:text-slate-200">
                    {item.disabled_agencies}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-slate-400">Active Users</p>
                  <p className="text-base font-bold text-indigo-600 dark:text-indigo-400">
                    {item.active_users}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters & View Tabs */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search agency name, code, or subscription plan..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-800 outline-none transition focus:border-crimson-500 focus:bg-white dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {([
            { id: 'all', label: 'All Agencies' },
            { id: 'active', label: 'Active Panels' },
            { id: 'disabled', label: 'Disabled / Restricted' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === tab.id
                  ? 'bg-crimson-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-charcoal-750 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
          {selectedPanelFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedPanelFilter('all')}
              className="inline-flex items-center gap-1 rounded-xl border border-crimson-200 bg-crimson-50 px-2.5 py-1.5 text-[11px] font-semibold text-crimson-700 dark:border-crimson-900/50 dark:bg-crimson-950/40 dark:text-crimson-300"
            >
              {PANEL_META[selectedPanelFilter].shortLabel}
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Agency-wise Panel Assignment Matrix */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <RefreshCw className="mr-2 h-4 w-4 animate-spin text-crimson-600" />
            Loading agency panel matrix from PostgreSQL...
          </div>
        ) : filteredAgencies.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
            No agencies match your current panel filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-charcoal-700 dark:bg-charcoal-750 dark:text-slate-300">
                  <th className="px-4 py-3">Agency</th>
                  <th className="px-4 py-3">Subscription Plan</th>
                  <th className="px-4 py-3 text-center">Axxess Central</th>
                  <th className="px-4 py-3 text-center">Home Health</th>
                  <th className="px-4 py-3 text-center">Home Care</th>
                  <th className="px-4 py-3">Panel Usage</th>
                  <th className="px-4 py-3 text-right">Module Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-charcoal-700">
                {filteredAgencies.map((agency) => {
                  const planPanels = agency.subscription.plan_panels || [];
                  return (
                    <tr
                      key={agency.id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-charcoal-750/50"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {agency.display_name || agency.name}
                          </span>
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-charcoal-700 dark:text-slate-300">
                            {agency.code}
                          </span>
                        </div>
                        {agency.access_restricted ? (
                          <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                            <Lock className="h-2.5 w-2.5" />
                            Restricted: {agency.restriction_reason}
                          </div>
                        ) : (
                          <div className="mt-1 text-[11px] capitalize text-emerald-600 dark:text-emerald-400">
                            Status: {agency.agency_status}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-800 dark:text-slate-100">
                          {agency.subscription.plan_name || 'Standard / No Plan'}
                        </div>
                        {agency.subscription.ends_at && (
                          <div className="text-[11px] text-slate-400">
                            Ends: {formatDate(agency.subscription.ends_at)}
                          </div>
                        )}
                        {planPanels.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {planPanels.map((p) => (
                              <span
                                key={p}
                                className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-slate-600 dark:bg-charcoal-700 dark:text-slate-300"
                              >
                                {PANEL_META[p]?.shortLabel || p}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      {(['central', 'home_health', 'home_care'] as PanelKey[]).map((panelKey) => {
                        const isConfigured = agency.configured_panels.includes(panelKey);
                        const isEffective = agency.effective_panels.includes(panelKey);
                        const blockedByPlan = planPanels.length > 0 && !planPanels.includes(panelKey);
                        const locked = agency.access_restricted || blockedByPlan;
                        const busy = togglingKey === `${agency.id}:${panelKey}`;

                        return (
                          <td key={panelKey} className="px-4 py-3.5 text-center">
                            <button
                              type="button"
                              disabled={busy || (locked && !isConfigured)}
                              onClick={() => void handleTogglePanel(agency, panelKey)}
                              title={
                                agency.access_restricted
                                  ? agency.restriction_reason || 'Access restricted'
                                  : blockedByPlan
                                  ? `Not included in ${agency.subscription.plan_name || 'current'} plan`
                                  : isEffective
                                  ? `Disable ${PANEL_META[panelKey].label}`
                                  : `Enable ${PANEL_META[panelKey].label}`
                              }
                              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                                isEffective
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : locked
                                  ? 'cursor-not-allowed border-rose-200 bg-rose-50/70 text-rose-600 opacity-80 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300'
                                  : 'border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-400'
                              }`}
                            >
                              {locked ? (
                                <Lock className="h-3 w-3" />
                              ) : (
                                <span
                                  className={`h-2 w-2 rounded-full ${
                                    isEffective ? 'bg-emerald-500' : 'bg-slate-400'
                                  }`}
                                />
                              )}
                              {busy
                                ? 'Saving...'
                                : isEffective
                                ? 'Enabled'
                                : agency.access_restricted
                                ? 'Restricted'
                                : blockedByPlan
                                ? 'Plan Locked'
                                : 'Disabled'}
                            </button>
                          </td>
                        );
                      })}

                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                          <Users className="h-3.5 w-3.5 text-indigo-500" />
                          <span>{agency.usage.total_users} active users</span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                          <Activity className="h-3 w-3" />
                          <span>
                            {agency.usage.patient_count} patients • {agency.usage.visit_count} visits
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openModuleModal(agency)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5 text-crimson-600" />
                          Modules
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

      {/* Module Access Control Modal */}
      {moduleAgency && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="animate-scaleIn flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-800">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-charcoal-700">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Module Access Control — {moduleAgency.display_name || moduleAgency.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enable or restrict granular modules inside each Axxess panel for this agency.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModuleAgency(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-charcoal-750"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {(['central', 'home_health', 'home_care'] as PanelKey[]).map((panelKey) => {
                const meta = PANEL_META[panelKey];
                const Icon = meta.icon;
                const panelEnabled = moduleAgency.effective_panels.includes(panelKey);
                const selectedModules = moduleDraft[panelKey] || [];
                const allSelected = PANEL_MODULES[panelKey].every((m) => selectedModules.includes(m.key));

                return (
                  <div
                    key={panelKey}
                    className="rounded-2xl border border-slate-200 p-4 dark:border-charcoal-700"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${meta.tone}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                              {meta.label}
                            </h3>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                panelEnabled
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : 'bg-slate-100 text-slate-500 dark:bg-charcoal-750 dark:text-slate-400'
                              }`}
                            >
                              {panelEnabled ? 'Panel Active' : 'Panel Disabled/Restricted'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {selectedModules.length} of {PANEL_MODULES[panelKey].length} modules enabled
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setPanelAllModules(panelKey, !allSelected)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-crimson-600 hover:bg-crimson-50 dark:border-charcoal-600 dark:hover:bg-crimson-950/30"
                      >
                        {allSelected ? 'Clear All' : 'Enable All'}
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {PANEL_MODULES[panelKey].map((mod) => {
                        const checked = selectedModules.includes(mod.key);
                        return (
                          <button
                            key={mod.key}
                            type="button"
                            onClick={() => toggleModuleItem(panelKey, mod.key)}
                            className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                              checked
                                ? 'border-crimson-200 bg-crimson-50/50 text-slate-900 dark:border-crimson-900/50 dark:bg-crimson-950/20 dark:text-white'
                                : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50 dark:border-charcoal-700 dark:bg-charcoal-750 dark:text-slate-400'
                            }`}
                          >
                            <span>{mod.label}</span>
                            <span
                              className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                                checked
                                  ? 'border-crimson-600 bg-crimson-600 text-white'
                                  : 'border-slate-300 bg-white text-transparent dark:border-charcoal-600 dark:bg-charcoal-800'
                              }`}
                            >
                              <Check className="h-3 w-3" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 px-6 py-4 dark:border-charcoal-700">
              <button
                type="button"
                onClick={() => setModuleAgency(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-charcoal-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingModules}
                onClick={() => void handleSaveModules()}
                className="rounded-xl bg-crimson-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-crimson-700 disabled:opacity-60"
              >
                {savingModules ? 'Saving...' : 'Save Module Access'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
