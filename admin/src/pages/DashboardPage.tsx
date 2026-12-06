import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  PauseCircle,
  Users,
  CreditCard,
  AlertTriangle,
  DollarSign,
  Calendar,
  RefreshCw,
  ArrowUpRight,
  LifeBuoy,
  Clock,
  Receipt,
  LayoutGrid,
  Inbox,
  Video,
  UserPlus,
} from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdmin } from '../context/AdminContext';
import { DashboardDateRange, DashboardResponseData } from '../types/admin';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(amount || 0);
}

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const DashboardPage: React.FC = () => {
  const { setActiveTab, showToast } = useAdmin();

  const [range, setRange] = useState<DashboardDateRange>('month');
  const [customStart, setCustomStart] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [appliedCustom, setAppliedCustom] = useState<{ start: string; end: string } | null>(null);

  const [data, setData] = useState<DashboardResponseData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await adminApi.getDashboard({
        range,
        startDate: range === 'custom' ? (appliedCustom?.start || customStart) : undefined,
        endDate: range === 'custom' ? (appliedCustom?.end || customEnd) : undefined,
      });
      if (res.success) {
        setData(res.data);
      }
    } catch (err: any) {
      const msg = err?.message || 'Failed to load dashboard data';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [range, appliedCustom, customStart, customEnd, showToast]);

  useEffect(() => {
    if (range !== 'custom' || appliedCustom) {
      void loadDashboard();
    }
  }, [range, appliedCustom, loadDashboard]);

  const handleRangeClick = (nextRange: DashboardDateRange) => {
    setRange(nextRange);
    if (nextRange !== 'custom') {
      setAppliedCustom(null);
    } else {
      setAppliedCustom({ start: customStart, end: customEnd });
    }
  };

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customStart || !customEnd || customStart > customEnd) {
      showToast('Please select a valid start and end date.', 'warning');
      return;
    }
    setRange('custom');
    setAppliedCustom({ start: customStart, end: customEnd });
  };

  const stats = data?.stats;
  const sections = data?.sections;
  const activeRatio = stats && stats.totalAgencies > 0
    ? Math.round((stats.activeAgencies / stats.totalAgencies) * 100)
    : 0;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-10 animate-fadeIn">
      {/* Page Header */}
      <div className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-slideUp">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-rose-700 text-white flex items-center justify-center shadow-md shadow-rose-500/20 shrink-0">
            <LayoutGrid size={22} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
              Dashboard Overview
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Real-time platform metrics, agency growth, revenue, subscriptions, demos, and support activity
            </p>
          </div>
        </div>
      </div>

      {/* 1. Filter Toolbar */}
      <div className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 animate-slideUp">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1.5">
            <Calendar size={14} className="text-rose-600" />
            <span>Date Filter</span>
          </span>
          {(
            [
              { id: 'today', label: 'Today' },
              { id: 'week', label: 'This Week' },
              { id: 'month', label: 'This Month' },
              { id: 'custom', label: 'Custom Date Range' },
            ] as Array<{ id: DashboardDateRange; label: string }>
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => handleRangeClick(btn.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer border ${
                range === btn.id
                  ? 'bg-rose-600 text-white border-rose-600 shadow-sm shadow-rose-500/20'
                  : 'bg-pearl-50 dark:bg-charcoal-800 text-slate-600 dark:text-slate-300 border-pearl-200 dark:border-charcoal-700 hover:border-rose-300 hover:text-rose-600'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {range === 'custom' && (
            <form onSubmit={handleApplyCustom} className="flex flex-wrap items-center gap-2 animate-scaleIn">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50 dark:bg-charcoal-800 text-xs font-semibold text-slate-800 dark:text-slate-200"
                aria-label="Start date"
              />
              <span className="text-xs text-slate-400 font-bold">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50 dark:bg-charcoal-800 text-xs font-semibold text-slate-800 dark:text-slate-200"
                aria-label="End date"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-rose-600 text-white text-xs font-bold hover:opacity-90 transition cursor-pointer"
              >
                Apply
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={() => void loadDashboard()}
            disabled={loading}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50 dark:bg-charcoal-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-rose-300 hover:text-rose-600 transition cursor-pointer disabled:opacity-60"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin text-rose-600' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50 dark:border-rose-900/50 dark:bg-rose-950/30 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* 2. Dashboard Statistics (7 Live KPI Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Agencies */}
        <button
          type="button"
          onClick={() => setActiveTab('agency-management')}
          style={{ animationDelay: '0ms' }}
          className="text-left bg-white dark:bg-charcoal-850 p-5 rounded-2xl border border-pearl-200 dark:border-charcoal-700 shadow-2xs hover:shadow-md hover:-translate-y-0.5 hover:border-rose-300 transition-all cursor-pointer animate-slideUp group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Total Agencies
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Building2 size={18} />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-950 dark:text-white mt-2">
            {loading && !stats ? '—' : stats?.totalAgencies ?? 0}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>Registered organizations</span>
            <ArrowUpRight size={13} className="text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        </button>

        {/* Active Agencies */}
        <div
          style={{ animationDelay: '40ms' }}
          className="bg-white dark:bg-charcoal-850 p-5 rounded-2xl border border-pearl-200 dark:border-charcoal-700 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all animate-slideUp"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Active Agencies
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className="text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-2">
            {loading && !stats ? '—' : stats?.activeAgencies ?? 0}
          </div>
          <div className="mt-2.5 space-y-1">
            <div className="w-full h-1.5 rounded-full bg-pearl-100 dark:bg-charcoal-750 overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-700"
                style={{ width: `${activeRatio}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-500 font-semibold">{activeRatio}% operational</div>
          </div>
        </div>

        {/* Inactive Agencies */}
        <div
          style={{ animationDelay: '80ms' }}
          className="bg-white dark:bg-charcoal-850 p-5 rounded-2xl border border-pearl-200 dark:border-charcoal-700 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all animate-slideUp"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Inactive Agencies
            </span>
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-charcoal-750 text-slate-500 flex items-center justify-center">
              <PauseCircle size={18} />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-white mt-2">
            {loading && !stats ? '—' : stats?.inactiveAgencies ?? 0}
          </div>
          <div className="mt-2 text-[11px] text-slate-500">Suspended or deactivated</div>
        </div>

        {/* Total Users */}
        <button
          type="button"
          onClick={() => setActiveTab('role-permission-management')}
          style={{ animationDelay: '120ms' }}
          className="text-left bg-white dark:bg-charcoal-850 p-5 rounded-2xl border border-pearl-200 dark:border-charcoal-700 shadow-2xs hover:shadow-md hover:-translate-y-0.5 hover:border-indigo-300 transition-all cursor-pointer animate-slideUp group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Total Users
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Users size={18} />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-950 dark:text-white mt-2">
            {loading && !stats ? '—' : stats?.totalUsers ?? 0}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>Platform &amp; agency staff</span>
            <ArrowUpRight size={13} className="text-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        </button>

        {/* Active Subscriptions */}
        <button
          type="button"
          onClick={() => setActiveTab('subscription-plans')}
          style={{ animationDelay: '160ms' }}
          className="text-left bg-white dark:bg-charcoal-850 p-5 rounded-2xl border border-pearl-200 dark:border-charcoal-700 shadow-2xs hover:shadow-md hover:-translate-y-0.5 hover:border-sky-300 transition-all cursor-pointer animate-slideUp group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Active Subscriptions
            </span>
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <CreditCard size={18} />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-950 dark:text-white mt-2">
            {loading && !stats ? '—' : stats?.activeSubscriptions ?? 0}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>Active &amp; trial plans</span>
            <ArrowUpRight size={13} className="text-sky-500 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        </button>

        {/* Expiring Subscriptions */}
        <button
          type="button"
          onClick={() => setActiveTab('subscription-plans')}
          style={{ animationDelay: '200ms' }}
          className="text-left bg-white dark:bg-charcoal-850 p-5 rounded-2xl border border-pearl-200 dark:border-charcoal-700 shadow-2xs hover:shadow-md hover:-translate-y-0.5 hover:border-amber-300 transition-all cursor-pointer animate-slideUp group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Expiring Subscriptions
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <AlertTriangle size={18} />
            </div>
          </div>
          <div className="text-3xl font-black text-amber-600 dark:text-amber-400 mt-2">
            {loading && !stats ? '—' : stats?.expiringSubscriptions ?? 0}
          </div>
          <div className="mt-2 text-[11px] text-slate-500">Renewals due within 30 days</div>
        </button>

        {/* Monthly Subscription Revenue */}
        <button
          type="button"
          onClick={() => setActiveTab('payments-invoices')}
          style={{ animationDelay: '240ms' }}
          className="sm:col-span-2 text-left bg-gradient-to-br from-rose-600 via-rose-700 to-slate-900 text-white p-5 rounded-2xl shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all cursor-pointer animate-slideUp group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-rose-100">
              Monthly Subscription Revenue
            </span>
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center group-hover:scale-110 transition-transform">
              <DollarSign size={18} />
            </div>
          </div>
          <div className="text-3xl font-black mt-2 tracking-tight">
            {loading && !stats ? '—' : formatCurrency(stats?.monthlySubscriptionRevenue ?? 0)}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-rose-100/90">
            <span>
              Collected payments ({range === 'today' ? 'Today' : range === 'week' ? 'This Week' : range === 'custom' ? 'Custom Range' : 'This Month'})
            </span>
            <span className="inline-flex items-center gap-1 font-bold">
              View Invoices <ArrowUpRight size={13} />
            </span>
          </div>
        </button>
      </div>

      {/* 3. Dashboard Sections (8 Real Database Modules) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Section 1: Recently Registered Agencies */}
        <section className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 shadow-2xs overflow-hidden animate-slideUp">
          <div className="px-5 py-4 border-b border-pearl-100 dark:border-charcoal-750 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Building2 size={17} className="text-rose-600" />
              <h2 className="text-sm font-black text-slate-900 dark:text-white">Recently Registered Agencies</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('agency-management')}
              className="text-xs font-bold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
            >
              Manage <ArrowUpRight size={13} />
            </button>
          </div>
          <div className="divide-y divide-pearl-100 dark:divide-charcoal-750">
            {!sections?.recentlyRegisteredAgencies?.length ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No agencies registered in the selected date range.
              </div>
            ) : (
              sections.recentlyRegisteredAgencies.map((ag) => (
                <div key={ag.id} className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-pearl-50/70 dark:hover:bg-charcoal-800/50 transition-colors">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      {ag.name} <span className="text-[10px] font-mono text-slate-400 ml-1">{ag.code}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {[ag.agency_type, ag.city, ag.state].filter(Boolean).join(' • ') || 'Healthcare Agency'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      ag.is_active
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-charcoal-750 dark:text-slate-300'
                    }`}>
                      {ag.is_active ? 'Active' : 'Inactive'}
                    </span>
                    <div className="text-[10px] text-slate-400 mt-0.5">{formatDate(ag.created_at)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Section 2: Recently Added Platform Users */}
        <section className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 shadow-2xs overflow-hidden animate-slideUp">
          <div className="px-5 py-4 border-b border-pearl-100 dark:border-charcoal-750 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <UserPlus size={17} className="text-indigo-600" />
              <h2 className="text-sm font-black text-slate-900 dark:text-white">Recently Added Platform Users</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('role-permission-management')}
              className="text-xs font-bold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
            >
              View All <ArrowUpRight size={13} />
            </button>
          </div>
          <div className="divide-y divide-pearl-100 dark:divide-charcoal-750">
            {!sections?.recentlyAddedUsers?.length ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No platform users added in the selected date range.
              </div>
            ) : (
              sections.recentlyAddedUsers.map((u) => (
                <div key={u.id} className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-pearl-50/70 dark:hover:bg-charcoal-800/50 transition-colors">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{u.full_name}</div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {u.email} • {u.agency_name || 'Unassigned'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 capitalize">
                      {u.role?.replace(/_/g, ' ')}
                    </span>
                    <div className="text-[10px] text-slate-400 mt-0.5">{formatDate(u.created_at)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Section 3: Upcoming Subscription Expiry */}
        <section className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 shadow-2xs overflow-hidden animate-slideUp">
          <div className="px-5 py-4 border-b border-pearl-100 dark:border-charcoal-750 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Clock size={17} className="text-amber-600" />
              <h2 className="text-sm font-black text-slate-900 dark:text-white">Upcoming Subscription Expiry</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('subscription-plans')}
              className="text-xs font-bold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
            >
              Plans <ArrowUpRight size={13} />
            </button>
          </div>
          <div className="divide-y divide-pearl-100 dark:divide-charcoal-750">
            {!sections?.upcomingSubscriptionExpiry?.length ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No subscriptions expiring within the next 45 days.
              </div>
            ) : (
              sections.upcomingSubscriptionExpiry.map((sub) => (
                <div key={sub.id} className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-pearl-50/70 dark:hover:bg-charcoal-800/50 transition-colors">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{sub.agency_name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{sub.plan_name || 'Standard Plan'}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      sub.days_remaining <= 7
                        ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                        : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                    }`}>
                      {sub.days_remaining}d remaining
                    </span>
                    <div className="text-[10px] text-slate-400 mt-0.5">Ends {formatDate(sub.ends_at)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Section 4: Recent Payments */}
        <section className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 shadow-2xs overflow-hidden animate-slideUp">
          <div className="px-5 py-4 border-b border-pearl-100 dark:border-charcoal-750 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Receipt size={17} className="text-emerald-600" />
              <h2 className="text-sm font-black text-slate-900 dark:text-white">Recent Payments</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('payments-invoices')}
              className="text-xs font-bold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
            >
              All Invoices <ArrowUpRight size={13} />
            </button>
          </div>
          <div className="divide-y divide-pearl-100 dark:divide-charcoal-750">
            {!sections?.recentPayments?.length ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No payment transactions recorded in the selected date range.
              </div>
            ) : (
              sections.recentPayments.map((pay) => (
                <div key={pay.id} className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-pearl-50/70 dark:hover:bg-charcoal-800/50 transition-colors">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{pay.agency_name}</div>
                    <div className="text-[11px] font-mono text-slate-400 truncate">{pay.transaction_id}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(Number(pay.amount))}
                    </div>
                    <div className="text-[10px] text-slate-400 capitalize">
                      {pay.status} • {formatDate(pay.paid_at)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Section 5: Pending Support Tickets */}
        <section className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 shadow-2xs overflow-hidden animate-slideUp">
          <div className="px-5 py-4 border-b border-pearl-100 dark:border-charcoal-750 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <LifeBuoy size={17} className="text-rose-600" />
              <h2 className="text-sm font-black text-slate-900 dark:text-white">Pending Support Tickets</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('support-tickets')}
              className="text-xs font-bold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
            >
              Ticket Queue <ArrowUpRight size={13} />
            </button>
          </div>
          <div className="divide-y divide-pearl-100 dark:divide-charcoal-750">
            {!sections?.pendingSupportTickets?.length ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No pending support tickets.
              </div>
            ) : (
              sections.pendingSupportTickets.map((t) => (
                <div key={t.id} className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-pearl-50/70 dark:hover:bg-charcoal-800/50 transition-colors">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{t.subject}</div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {t.agency_name} • {t.category}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      t.priority === 'urgent' || t.priority === 'high'
                        ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                        : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                    }`}>
                      {t.priority}
                    </span>
                    <div className="text-[10px] text-slate-400 mt-0.5">{formatDate(t.created_at)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Section 6: Agency-wise Panel Usage */}
        <section className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 shadow-2xs overflow-hidden animate-slideUp">
          <div className="px-5 py-4 border-b border-pearl-100 dark:border-charcoal-750 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <LayoutGrid size={17} className="text-sky-600" />
              <h2 className="text-sm font-black text-slate-900 dark:text-white">Agency-wise Panel Usage</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('panel-management')}
              className="text-xs font-bold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
            >
              Configure <ArrowUpRight size={13} />
            </button>
          </div>
          <div className="divide-y divide-pearl-100 dark:divide-charcoal-750">
            {!sections?.agencyPanelUsage?.length ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No agency panel usage data available.
              </div>
            ) : (
              sections.agencyPanelUsage.map((ag) => {
                const panels = Array.isArray(ag.panel_access) ? ag.panel_access : [];
                return (
                  <div key={ag.id} className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-pearl-50/70 dark:hover:bg-charcoal-800/50 transition-colors">
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{ag.name}</div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {panels.length ? (
                          panels.map((p) => (
                            <span
                              key={p}
                              className="px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-[9px] font-bold uppercase"
                            >
                              {String(p).replace('_', ' ')}
                            </span>
                          ))
                        ) : (
                          <span className="text-[10px] text-slate-400">No panels enabled</span>
                        )}
                      </div>
                    </div>
                    <div className="text-right text-[11px] text-slate-500 shrink-0 font-mono">
                      <div><strong className="text-slate-800 dark:text-slate-200">{ag.user_count}</strong> users</div>
                      <div>{ag.patient_count} pts • {ag.branch_count} br</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Section 7: Recent Website Inquiries */}
        <section className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 shadow-2xs overflow-hidden animate-slideUp">
          <div className="px-5 py-4 border-b border-pearl-100 dark:border-charcoal-750 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Inbox size={17} className="text-purple-600" />
              <h2 className="text-sm font-black text-slate-900 dark:text-white">Recent Website Inquiries</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('sales-demo-management')}
              className="text-xs font-bold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
            >
              Sales &amp; Demos <ArrowUpRight size={13} />
            </button>
          </div>
          <div className="divide-y divide-pearl-100 dark:divide-charcoal-750">
            {!sections?.recentWebsiteInquiries?.length ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No website inquiries in the selected date range.
              </div>
            ) : (
              sections.recentWebsiteInquiries.map((inq) => (
                <div key={inq.id} className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-pearl-50/70 dark:hover:bg-charcoal-800/50 transition-colors">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      {inq.first_name} {inq.last_name} — {inq.company_name}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{inq.email}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 capitalize">
                      {inq.status?.replace(/_/g, ' ')}
                    </span>
                    <div className="text-[10px] text-slate-400 mt-0.5">{formatDate(inq.created_at)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Section 8: Upcoming Scheduled Demos */}
        <section className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 shadow-2xs overflow-hidden animate-slideUp">
          <div className="px-5 py-4 border-b border-pearl-100 dark:border-charcoal-750 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Video size={17} className="text-teal-600" />
              <h2 className="text-sm font-black text-slate-900 dark:text-white">Upcoming Scheduled Demos</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('sales-demo-management')}
              className="text-xs font-bold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
            >
              Schedule <ArrowUpRight size={13} />
            </button>
          </div>
          <div className="divide-y divide-pearl-100 dark:divide-charcoal-750">
            {!sections?.upcomingScheduledDemos?.length ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No upcoming scheduled demos.
              </div>
            ) : (
              sections.upcomingScheduledDemos.map((demo) => (
                <div key={demo.id} className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-pearl-50/70 dark:hover:bg-charcoal-800/50 transition-colors">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      {demo.company_name} ({demo.first_name} {demo.last_name})
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{formatDateTime(demo.scheduled_at)}</div>
                  </div>
                  <div className="text-right shrink-0">
                    {demo.meeting_link ? (
                      <a
                        href={demo.meeting_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600 text-white text-[10px] font-bold hover:bg-teal-700 transition"
                      >
                        Join <ArrowUpRight size={11} />
                      </a>
                    ) : (
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300 capitalize">
                        {demo.status}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
