import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  Plus,
  RefreshCw,
  Edit3,
  Archive,
  CheckCircle2,
  XCircle,
  Search,
  ArrowUpDown,
  RotateCw,
  History,
  Ban,
  X,
  Users,
  GitBranch,
  HardDrive,
  Clock,
  Sparkles,
} from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdmin } from '../context/AdminContext';
import {
  AdminAgency,
  AdminSubscription,
  AdminSubscriptionPlan,
  SubscriptionStatus,
} from '../types/admin';

const SUBSCRIPTION_STATUS_META: Record<SubscriptionStatus, { label: string; badgeClass: string }> = {
  trial: {
    label: 'Trial',
    badgeClass: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-300',
  },
  active: {
    label: 'Active',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
  expiring_soon: {
    label: 'Expiring Soon',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300',
  },
  expired: {
    label: 'Expired',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300',
  },
  cancelled: {
    label: 'Cancelled',
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-600 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-300',
  },
  suspended: {
    label: 'Suspended',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300',
  },
};

const PANEL_LABELS: Record<string, string> = {
  central: 'Axxess Central',
  home_health: 'Axxess Home Health',
  home_care: 'Axxess Home Care',
};

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function addMonthsIso(baseDate: string | null | undefined, months: number): string {
  const d = baseDate ? new Date(baseDate) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

export const SubscriptionPlansPage: React.FC = () => {
  const { showToast } = useAdmin();

  const [activeSection, setActiveSection] = useState<'plans' | 'subscriptions'>('plans');
  const [plans, setPlans] = useState<AdminSubscriptionPlan[]>([]);
  const [subscriptions, setSubscriptions] = useState<AdminSubscription[]>([]);
  const [agencies, setAgencies] = useState<AdminAgency[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Filters
  const [planStatusFilter, setPlanStatusFilter] = useState<'all' | 'active' | 'inactive' | 'archived'>('all');
  const [subSearch, setSubSearch] = useState('');
  const [subStatusFilter, setSubStatusFilter] = useState<'all' | SubscriptionStatus>('all');

  // Create / Edit Plan Modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<AdminSubscriptionPlan | null>(null);
  const [planForm, setPlanForm] = useState({
    name: '',
    description: '',
    monthlyPrice: '0',
    annualPrice: '0',
    currency: 'USD',
    panels: ['central', 'home_health'] as string[],
    maxUsers: '',
    maxBranches: '',
    storageLimitGb: '',
    featuresText: '',
    trialDays: '14',
    status: 'active',
  });

  // Assign New Subscription Modal
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({
    organizationId: '',
    planId: '',
    status: 'active' as SubscriptionStatus,
    startsAt: new Date().toISOString().slice(0, 10),
    endsAt: addMonthsIso(null, 12),
  });

  // Change / Upgrade / Downgrade / Renew Modal
  const [manageSub, setManageSub] = useState<AdminSubscription | null>(null);
  const [manageMode, setManageMode] = useState<'change' | 'renew'>('change');
  const [manageForm, setManageForm] = useState({
    planId: '',
    status: 'active' as SubscriptionStatus,
    endsAt: '',
  });

  // Subscription History Modal
  const [historyAgencyName, setHistoryAgencyName] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRows, setHistoryRows] = useState<AdminSubscription[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [plRes, subRes, agRes] = await Promise.all([
        adminApi.getSubscriptionPlans(),
        adminApi.getSubscriptions(),
        adminApi.getAgencies().catch(() => ({ success: true, agencies: [] as AdminAgency[] })),
      ]);
      if (plRes.success) setPlans(plRes.plans || []);
      if (subRes.success) setSubscriptions(subRes.subscriptions || []);
      if (agRes.success) setAgencies(agRes.agencies || []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load subscription & plan data', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const activePlans = plans.filter((p) => p.status === 'active').length;
    const activeSubs = subscriptions.filter((s) => (s.effective_status || s.status) === 'active').length;
    const expiringSoon = subscriptions.filter((s) => (s.effective_status || s.status) === 'expiring_soon').length;
    const trialSubs = subscriptions.filter((s) => (s.effective_status || s.status) === 'trial').length;
    return { activePlans, activeSubs, expiringSoon, trialSubs };
  }, [plans, subscriptions]);

  const filteredPlans = useMemo(() => {
    return plans.filter((p) => (planStatusFilter === 'all' ? true : p.status === planStatusFilter));
  }, [plans, planStatusFilter]);

  const filteredSubscriptions = useMemo(() => {
    const q = subSearch.toLowerCase().trim();
    return subscriptions.filter((s) => {
      const eff = s.effective_status || s.status;
      if (subStatusFilter !== 'all' && eff !== subStatusFilter) return false;
      if (!q) return true;
      return (
        (s.agency_name || '').toLowerCase().includes(q) ||
        (s.agency_code || '').toLowerCase().includes(q) ||
        (s.plan_name || '').toLowerCase().includes(q)
      );
    });
  }, [subscriptions, subSearch, subStatusFilter]);

  const openCreatePlanModal = () => {
    setEditingPlan(null);
    setPlanForm({
      name: '',
      description: '',
      monthlyPrice: '299',
      annualPrice: '2990',
      currency: 'USD',
      panels: ['central', 'home_health'],
      maxUsers: '50',
      maxBranches: '5',
      storageLimitGb: '100',
      featuresText: 'Role-Based Access Control\nEVV & Clinical Notes\nAutomated Billing Exports\n24/7 Priority Support',
      trialDays: '14',
      status: 'active',
    });
    setPlanModalOpen(true);
  };

  const openEditPlanModal = (plan: AdminSubscriptionPlan) => {
    setEditingPlan(plan);
    setPlanForm({
      name: plan.name,
      description: plan.description || '',
      monthlyPrice: String(plan.monthly_price ?? 0),
      annualPrice: String(plan.annual_price ?? 0),
      currency: plan.currency || 'USD',
      panels: Array.isArray(plan.panels) ? plan.panels : [],
      maxUsers: plan.max_users != null ? String(plan.max_users) : '',
      maxBranches: plan.max_branches != null ? String(plan.max_branches) : '',
      storageLimitGb: plan.storage_limit_gb != null ? String(plan.storage_limit_gb) : '',
      featuresText: Array.isArray(plan.features) ? plan.features.join('\n') : '',
      trialDays: String(plan.trial_days ?? 0),
      status: plan.status || 'active',
    });
    setPlanModalOpen(true);
  };

  const togglePlanPanel = (panel: string) => {
    setPlanForm((prev) => ({
      ...prev,
      panels: prev.panels.includes(panel)
        ? prev.panels.filter((p) => p !== panel)
        : [...prev.panels, panel],
    }));
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planForm.name.trim()) {
      showToast('Plan name is required', 'warning');
      return;
    }
    const features = planForm.featuresText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      name: planForm.name.trim(),
      description: planForm.description.trim(),
      monthlyPrice: Number(planForm.monthlyPrice || 0),
      annualPrice: Number(planForm.annualPrice || 0),
      currency: planForm.currency || 'USD',
      panels: planForm.panels,
      maxUsers: planForm.maxUsers ? Number(planForm.maxUsers) : null,
      maxBranches: planForm.maxBranches ? Number(planForm.maxBranches) : null,
      storageLimitGb: planForm.storageLimitGb ? Number(planForm.storageLimitGb) : null,
      features,
      trialDays: Number(planForm.trialDays || 0),
      status: planForm.status,
    };
    try {
      setSaving(true);
      if (editingPlan) {
        await adminApi.updateSubscriptionPlan(editingPlan.id, payload);
        showToast(`Updated plan "${payload.name}"`, 'success');
      } else {
        await adminApi.createSubscriptionPlan(payload);
        showToast(`Created plan "${payload.name}"`, 'success');
      }
      setPlanModalOpen(false);
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save subscription plan', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePlanStatusChange = async (
    plan: AdminSubscriptionPlan,
    status: 'active' | 'inactive' | 'archived'
  ) => {
    try {
      await adminApi.updatePlanStatus(plan.id, status);
      showToast(`Plan "${plan.name}" marked as ${status}`, 'success');
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update plan status', 'error');
    }
  };

  const openAssignModal = () => {
    setAssignForm({
      organizationId: agencies[0]?.id || '',
      planId: plans.find((p) => p.status === 'active')?.id || '',
      status: 'active',
      startsAt: new Date().toISOString().slice(0, 10),
      endsAt: addMonthsIso(null, 12),
    });
    setAssignOpen(true);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignForm.organizationId || !assignForm.planId) {
      showToast('Select both an agency and an active plan', 'warning');
      return;
    }
    try {
      setSaving(true);
      await adminApi.assignAgencySubscription(assignForm.organizationId, {
        planId: assignForm.planId,
        startsAt: assignForm.startsAt || undefined,
        endsAt: assignForm.endsAt || undefined,
        status: assignForm.status,
      });
      showToast('Subscription assigned to agency', 'success');
      setAssignOpen(false);
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to assign subscription', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openManageSubModal = (sub: AdminSubscription, mode: 'change' | 'renew') => {
    setManageSub(sub);
    setManageMode(mode);
    setManageForm({
      planId: sub.plan_id || plans.find((p) => p.status === 'active')?.id || '',
      status: mode === 'renew' ? 'active' : sub.status,
      endsAt: mode === 'renew' ? addMonthsIso(sub.ends_at, 12) : sub.ends_at?.slice(0, 10) || '',
    });
  };

  const handleManageSubSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manageSub) return;
    try {
      setSaving(true);
      await adminApi.updateSubscription(manageSub.id, {
        planId: manageForm.planId || undefined,
        status: manageForm.status,
        endsAt: manageForm.endsAt || undefined,
      });
      showToast(
        manageMode === 'renew' ? 'Subscription renewed' : 'Subscription plan updated',
        'success'
      );
      setManageSub(null);
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update subscription', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickSubStatus = async (sub: AdminSubscription, status: SubscriptionStatus) => {
    try {
      await adminApi.updateSubscription(sub.id, { status });
      showToast(`Subscription for ${sub.agency_name} marked as ${status}`, 'info');
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update subscription status', 'error');
    }
  };

  const openHistoryModal = async (sub: AdminSubscription) => {
    setHistoryAgencyName(sub.agency_name);
    setHistoryOpen(true);
    setHistoryRows([]);
    try {
      setHistoryLoading(true);
      const res = await adminApi.getAgencySubscriptionHistory(sub.organization_id);
      if (res.success) setHistoryRows(res.history || []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load subscription history', 'error');
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-rose-700 text-white flex items-center justify-center shadow-md shadow-rose-500/20 shrink-0">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Subscription & Plans
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Configure SaaS pricing tiers, panel & feature limits, and manage agency subscription lifecycles.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openAssignModal}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200"
          >
            <Plus className="h-3.5 w-3.5 text-crimson-600" />
            Assign Subscription
          </button>
          <button
            type="button"
            onClick={openCreatePlanModal}
            className="inline-flex items-center gap-2 rounded-xl bg-crimson-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-crimson-700"
          >
            <Plus className="h-4 w-4" />
            Create New Plan
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Active SaaS Plans', value: stats.activePlans, icon: Sparkles, tone: 'text-crimson-600 bg-crimson-50 dark:bg-crimson-950/40' },
          { label: 'Active Subscriptions', value: stats.activeSubs, icon: CheckCircle2, tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40' },
          { label: 'Trial Subscriptions', value: stats.trialSubs, icon: Clock, tone: 'text-sky-600 bg-sky-50 dark:bg-sky-950/40' },
          { label: 'Expiring Soon (≤14d)', value: stats.expiringSoon, icon: RotateCw, tone: 'text-amber-600 bg-amber-50 dark:bg-amber-950/40' },
        ].map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              style={{ animationDelay: `${idx * 45}ms` }}
              className="animate-slideUp flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800"
            >
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
                <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{item.value}</p>
              </div>
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.tone}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Section Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-2 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveSection('plans')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeSection === 'plans'
                ? 'bg-crimson-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-charcoal-750'
            }`}
          >
            Subscription Plans ({plans.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('subscriptions')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeSection === 'subscriptions'
                ? 'bg-crimson-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-charcoal-750'
            }`}
          >
            Agency Subscriptions ({subscriptions.length})
          </button>
        </div>

        {activeSection === 'plans' && (
          <div className="flex items-center gap-1.5 px-2">
            {(['all', 'active', 'inactive', 'archived'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setPlanStatusFilter(st)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                  planStatusFilter === st
                    ? 'bg-slate-900 text-white dark:bg-crimson-600'
                    : 'bg-slate-100 text-slate-600 dark:bg-charcoal-750 dark:text-slate-300'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 1: SUBSCRIPTION PLANS */}
      {activeSection === 'plans' ? (
        loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200/80 bg-white py-16 text-sm text-slate-500 dark:border-charcoal-700 dark:bg-charcoal-800">
            <RefreshCw className="mr-2 h-4 w-4 animate-spin text-crimson-600" />
            Loading subscription plans from PostgreSQL...
          </div>
        ) : filteredPlans.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white py-16 text-center text-sm text-slate-500 dark:border-charcoal-700 dark:bg-charcoal-800">
            No subscription plans found. Click &ldquo;Create New Plan&rdquo; to add your first SaaS tier.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {filteredPlans.map((plan, idx) => (
              <div
                key={plan.id}
                style={{ animationDelay: `${idx * 45}ms` }}
                className="animate-slideUp flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:shadow-md dark:border-charcoal-700 dark:bg-charcoal-800"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">{plan.name}</h3>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {plan.description || 'No description'}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        plan.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : plan.status === 'archived'
                          ? 'bg-slate-200 text-slate-600 dark:bg-charcoal-700 dark:text-slate-300'
                          : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                      }`}
                    >
                      {plan.status}
                    </span>
                  </div>

                  {/* Pricing */}
                  <div className="mt-4 flex items-baseline gap-4 rounded-xl bg-slate-50 p-3 dark:bg-charcoal-750">
                    <div>
                      <span className="text-xl font-extrabold text-slate-900 dark:text-white">
                        ${Number(plan.monthly_price || 0).toLocaleString()}
                      </span>
                      <span className="text-[11px] text-slate-500"> / mo</span>
                    </div>
                    <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      ${Number(plan.annual_price || 0).toLocaleString()} / yr
                    </div>
                  </div>

                  {/* Limits */}
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
                    <div className="rounded-lg border border-slate-100 p-2 dark:border-charcoal-700">
                      <Users className="mx-auto h-3.5 w-3.5 text-indigo-500" />
                      <div className="mt-1 font-bold text-slate-800 dark:text-slate-100">
                        {plan.max_users ?? 'Unlimited'}
                      </div>
                      <div className="text-[10px] text-slate-400">Max Users</div>
                    </div>
                    <div className="rounded-lg border border-slate-100 p-2 dark:border-charcoal-700">
                      <GitBranch className="mx-auto h-3.5 w-3.5 text-emerald-500" />
                      <div className="mt-1 font-bold text-slate-800 dark:text-slate-100">
                        {plan.max_branches ?? 'Unlimited'}
                      </div>
                      <div className="text-[10px] text-slate-400">Branches</div>
                    </div>
                    <div className="rounded-lg border border-slate-100 p-2 dark:border-charcoal-700">
                      <HardDrive className="mx-auto h-3.5 w-3.5 text-amber-500" />
                      <div className="mt-1 font-bold text-slate-800 dark:text-slate-100">
                        {plan.storage_limit_gb != null ? `${plan.storage_limit_gb} GB` : 'Unlimited'}
                      </div>
                      <div className="text-[10px] text-slate-400">Storage</div>
                    </div>
                  </div>

                  {/* Included Panels */}
                  <div className="mt-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Included Panels
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {(plan.panels || []).map((p) => (
                        <span
                          key={p}
                          className="rounded-lg bg-crimson-50 px-2 py-0.5 text-[10px] font-semibold text-crimson-700 dark:bg-crimson-950/40 dark:text-crimson-300"
                        >
                          {PANEL_LABELS[p] || p}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Features */}
                  {Array.isArray(plan.features) && plan.features.length > 0 && (
                    <ul className="mt-3 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                      {plan.features.slice(0, 4).map((feat, i) => (
                        <li key={i} className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-500" />
                          <span className="truncate">{feat}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-charcoal-700">
                  <span className="text-[11px] font-semibold text-slate-500">
                    {plan.trial_days || 0}d trial • {plan.active_subscribers || 0} active
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditPlanModal(plan)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-charcoal-600 dark:text-slate-200"
                    >
                      <Edit3 className="h-3 w-3" />
                      Edit
                    </button>
                    {plan.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={() =>
                          void handlePlanStatusChange(
                            plan,
                            plan.status === 'active' ? 'inactive' : 'active'
                          )
                        }
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-charcoal-600 dark:text-slate-200"
                      >
                        {plan.status === 'active' ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                    {plan.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={() => void handlePlanStatusChange(plan, 'archived')}
                        title="Archive Plan"
                        className="rounded-lg border border-rose-200 p-1 text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* SECTION 2: AGENCY SUBSCRIPTIONS */
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 lg:max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={subSearch}
                onChange={(e) => setSubSearch(e.target.value)}
                placeholder="Search by agency name, code, or plan..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSubStatusFilter('all')}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  subStatusFilter === 'all'
                    ? 'bg-crimson-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-charcoal-750 dark:text-slate-300'
                }`}
              >
                All
              </button>
              {(Object.keys(SUBSCRIPTION_STATUS_META) as SubscriptionStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSubStatusFilter(st)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    subStatusFilter === st
                      ? 'bg-crimson-600 text-white'
                      : 'bg-slate-100 text-slate-600 dark:bg-charcoal-750 dark:text-slate-300'
                  }`}
                >
                  {SUBSCRIPTION_STATUS_META[st].label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800">
            {loading ? (
              <div className="flex items-center justify-center py-16 text-sm text-slate-500">
                <RefreshCw className="mr-2 h-4 w-4 animate-spin text-crimson-600" />
                Loading agency subscriptions...
              </div>
            ) : filteredSubscriptions.length === 0 ? (
              <div className="py-16 text-center text-sm text-slate-500">
                No agency subscriptions match your current filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-charcoal-700 dark:bg-charcoal-750 dark:text-slate-300">
                      <th className="px-4 py-3">Agency</th>
                      <th className="px-4 py-3">Plan & Pricing</th>
                      <th className="px-4 py-3">Start Date</th>
                      <th className="px-4 py-3">Expiry Date</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-charcoal-700">
                    {filteredSubscriptions.map((sub) => {
                      const effStatus = sub.effective_status || sub.status;
                      const meta = SUBSCRIPTION_STATUS_META[effStatus] || SUBSCRIPTION_STATUS_META.active;
                      return (
                        <tr key={sub.id} className="transition hover:bg-slate-50/70 dark:hover:bg-charcoal-750/50">
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900 dark:text-white">{sub.agency_name}</div>
                            {sub.agency_code && (
                              <div className="font-mono text-[10px] text-slate-400">{sub.agency_code}</div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-800 dark:text-slate-100">
                              {sub.plan_name || 'Unassigned Plan'}
                            </div>
                            {sub.monthly_price != null && (
                              <div className="text-[11px] text-slate-400">
                                ${Number(sub.monthly_price).toLocaleString()}/mo • ${Number(sub.annual_price || 0).toLocaleString()}/yr
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                            {formatDate(sub.starts_at)}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-200">
                            {formatDate(sub.ends_at)}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}>
                              {meta.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openManageSubModal(sub, 'change')}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200"
                              >
                                <ArrowUpDown className="h-3 w-3 text-indigo-500" />
                                Change Plan
                              </button>
                              <button
                                type="button"
                                onClick={() => openManageSubModal(sub, 'renew')}
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
                              >
                                <RotateCw className="h-3 w-3" />
                                Renew
                              </button>
                              <button
                                type="button"
                                onClick={() => void openHistoryModal(sub)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-charcoal-600 dark:text-slate-300"
                              >
                                <History className="h-3 w-3" />
                              </button>
                              {effStatus !== 'cancelled' && (
                                <button
                                  type="button"
                                  onClick={() => void handleQuickSubStatus(sub, 'cancelled')}
                                  title="Cancel Subscription"
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400"
                                >
                                  <Ban className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Plan Modal */}
      {planModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="animate-scaleIn flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-800">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-charcoal-700">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {editingPlan ? `Edit Plan: ${editingPlan.name}` : 'Create New Subscription Plan'}
              </h2>
              <button type="button" onClick={() => setPlanModalOpen(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSavePlan} className="flex-1 space-y-4 overflow-y-auto p-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Plan Name *</label>
                  <input
                    type="text"
                    required
                    value={planForm.name}
                    onChange={(e) => setPlanForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Enterprise Suite"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Plan Status</label>
                  <select
                    value={planForm.status}
                    onChange={(e) => setPlanForm((p) => ({ ...p, status: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Monthly Price (USD) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={planForm.monthlyPrice}
                    onChange={(e) => setPlanForm((p) => ({ ...p, monthlyPrice: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Annual Price (USD) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={planForm.annualPrice}
                    onChange={(e) => setPlanForm((p) => ({ ...p, annualPrice: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Maximum Users</label>
                  <input
                    type="number"
                    min="1"
                    value={planForm.maxUsers}
                    onChange={(e) => setPlanForm((p) => ({ ...p, maxUsers: e.target.value }))}
                    placeholder="Blank = Unlimited"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Maximum Branches</label>
                  <input
                    type="number"
                    min="1"
                    value={planForm.maxBranches}
                    onChange={(e) => setPlanForm((p) => ({ ...p, maxBranches: e.target.value }))}
                    placeholder="Blank = Unlimited"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Storage Limit (GB)</label>
                  <input
                    type="number"
                    min="1"
                    value={planForm.storageLimitGb}
                    onChange={(e) => setPlanForm((p) => ({ ...p, storageLimitGb: e.target.value }))}
                    placeholder="Blank = Unlimited"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Trial Period (Days)</label>
                  <input
                    type="number"
                    min="0"
                    value={planForm.trialDays}
                    onChange={(e) => setPlanForm((p) => ({ ...p, trialDays: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Plan Description</label>
                <textarea
                  rows={2}
                  value={planForm.description}
                  onChange={(e) => setPlanForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">Available Panels</label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(PANEL_LABELS).map(([key, label]) => {
                    const active = planForm.panels.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => togglePlanPanel(key)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'border-crimson-600 bg-crimson-600 text-white'
                            : 'border-slate-200 bg-white text-slate-600 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Available Features (one per line)
                </label>
                <textarea
                  rows={4}
                  value={planForm.featuresText}
                  onChange={(e) => setPlanForm((p) => ({ ...p, featuresText: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4 dark:border-charcoal-700">
                <button
                  type="button"
                  onClick={() => setPlanModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-crimson-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-crimson-700 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingPlan ? 'Save Plan' : 'Create Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Subscription Modal */}
      {assignOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="animate-scaleIn w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-800">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-charcoal-700">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Assign Subscription</h2>
              <button type="button" onClick={() => setAssignOpen(false)} className="rounded-lg p-1.5 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAssignSubmit} className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Agency *</label>
                <select
                  required
                  value={assignForm.organizationId}
                  onChange={(e) => setAssignForm((p) => ({ ...p, organizationId: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                >
                  <option value="">Select agency...</option>
                  {agencies.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.display_name || ag.name} ({ag.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Subscription Plan *</label>
                <select
                  required
                  value={assignForm.planId}
                  onChange={(e) => setAssignForm((p) => ({ ...p, planId: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                >
                  <option value="">Select active plan...</option>
                  {plans.filter((p) => p.status === 'active').map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (${p.monthly_price}/mo)
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Start Date</label>
                  <input
                    type="date"
                    value={assignForm.startsAt}
                    onChange={(e) => setAssignForm((p) => ({ ...p, startsAt: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Expiry Date</label>
                  <input
                    type="date"
                    value={assignForm.endsAt}
                    onChange={(e) => setAssignForm((p) => ({ ...p, endsAt: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Initial Status</label>
                <select
                  value={assignForm.status}
                  onChange={(e) => setAssignForm((p) => ({ ...p, status: e.target.value as SubscriptionStatus }))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                >
                  <option value="active">Active</option>
                  <option value="trial">Trial</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-charcoal-700">
                <button type="button" onClick={() => setAssignOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="rounded-xl bg-crimson-600 px-5 py-2 text-xs font-semibold text-white hover:bg-crimson-700 disabled:opacity-60">
                  {saving ? 'Assigning...' : 'Assign Subscription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upgrade / Downgrade / Renew Modal */}
      {manageSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="animate-scaleIn w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-800">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-charcoal-700">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {manageMode === 'renew' ? 'Renew Subscription' : 'Upgrade / Downgrade / Change Plan'}
                </h2>
                <p className="text-xs text-slate-500">{manageSub.agency_name}</p>
              </div>
              <button type="button" onClick={() => setManageSub(null)} className="rounded-lg p-1.5 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleManageSubSubmit} className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Subscription Plan</label>
                <select
                  value={manageForm.planId}
                  onChange={(e) => setManageForm((p) => ({ ...p, planId: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                >
                  {plans.filter((p) => p.status !== 'archived').map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (${p.monthly_price}/mo)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Status</label>
                <select
                  value={manageForm.status}
                  onChange={(e) => setManageForm((p) => ({ ...p, status: e.target.value as SubscriptionStatus }))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                >
                  {(Object.keys(SUBSCRIPTION_STATUS_META) as SubscriptionStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {SUBSCRIPTION_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Expiry Date</label>
                <input
                  type="date"
                  value={manageForm.endsAt}
                  onChange={(e) => setManageForm((p) => ({ ...p, endsAt: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                />
                {manageMode === 'renew' && (
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setManageForm((p) => ({ ...p, endsAt: addMonthsIso(manageSub.ends_at, 1) }))}
                      className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                    >
                      +1 Month
                    </button>
                    <button
                      type="button"
                      onClick={() => setManageForm((p) => ({ ...p, endsAt: addMonthsIso(manageSub.ends_at, 12) }))}
                      className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                    >
                      +1 Year
                    </button>
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-charcoal-700">
                <button type="button" onClick={() => setManageSub(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="rounded-xl bg-crimson-600 px-5 py-2 text-xs font-semibold text-white hover:bg-crimson-700 disabled:opacity-60">
                  {saving ? 'Saving...' : manageMode === 'renew' ? 'Confirm Renewal' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Subscription History Modal */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="animate-scaleIn w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-800">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-charcoal-700">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Subscription History — {historyAgencyName}
                </h2>
                <p className="text-xs text-slate-500">All historical plan assignments and renewals</p>
              </div>
              <button type="button" onClick={() => setHistoryOpen(false)} className="rounded-lg p-1.5 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto px-6 py-3 dark:divide-charcoal-700">
              {historyLoading ? (
                <div className="py-10 text-center text-xs text-slate-500">Loading history...</div>
              ) : historyRows.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">No subscription history recorded.</div>
              ) : (
                historyRows.map((row) => (
                  <div key={row.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {row.plan_name || 'Plan'}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatDate(row.starts_at)} → {formatDate(row.ends_at)}
                      </p>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        (SUBSCRIPTION_STATUS_META[row.status] || SUBSCRIPTION_STATUS_META.active).badgeClass
                      }`}
                    >
                      {row.status}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="flex justify-end border-t border-slate-200 px-6 py-3.5 dark:border-charcoal-700">
              <button type="button" onClick={() => setHistoryOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
