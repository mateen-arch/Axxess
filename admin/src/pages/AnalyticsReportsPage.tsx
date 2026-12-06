import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  RefreshCw,
  FileSpreadsheet,
  FileDown,
  Building2,
  Users,
  CreditCard,
  DollarSign,
  Layers,
  Clock,
  LayoutGrid,
  Receipt,
  Globe,
  TrendingUp,
  Award,
  Activity,
} from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdmin } from '../context/AdminContext';
import { AdminAgency, AdminSubscriptionPlan } from '../types/admin';

type ReportKey =
  | 'agency_registration'
  | 'active_inactive_agency'
  | 'user_growth'
  | 'subscription'
  | 'monthly_revenue'
  | 'plan_wise_subscription'
  | 'subscription_expiry'
  | 'panel_usage'
  | 'payment'
  | 'website_inquiry'
  | 'demo_conversion'
  | 'sales_performance';

const REPORT_CATALOG: Array<{
  key: ReportKey;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'agency_registration', title: 'Agency Registration Report', subtitle: 'New agencies registered over time', icon: Building2 },
  { key: 'active_inactive_agency', title: 'Active/Inactive Agency Report', subtitle: 'Operational status distribution', icon: Activity },
  { key: 'user_growth', title: 'User Growth Report', subtitle: 'Monthly user signups & active users', icon: Users },
  { key: 'subscription', title: 'Subscription Report', subtitle: 'All agency subscription records', icon: CreditCard },
  { key: 'monthly_revenue', title: 'Monthly Revenue Report', subtitle: 'Collected SaaS revenue by month', icon: DollarSign },
  { key: 'plan_wise_subscription', title: 'Plan-wise Subscription Report', subtitle: 'Adoption across pricing tiers', icon: Layers },
  { key: 'subscription_expiry', title: 'Subscription Expiry Report', subtitle: 'Subscriptions expiring within 30 days', icon: Clock },
  { key: 'panel_usage', title: 'Panel Usage Report', subtitle: 'Central, Home Health & Home Care usage', icon: LayoutGrid },
  { key: 'payment', title: 'Payment Report', subtitle: 'Detailed payment ledger & statuses', icon: Receipt },
  { key: 'website_inquiry', title: 'Website Inquiry Report', subtitle: 'Book a Demo lead submissions', icon: Globe },
  { key: 'demo_conversion', title: 'Demo Conversion Report', subtitle: 'Lead-to-agency conversion funnel', icon: TrendingUp },
  { key: 'sales_performance', title: 'Sales Performance Report', subtitle: 'Sales executive conversion metrics', icon: Award },
];

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function exportCsvToExcel(filename: string, columns: string[], rows: Array<Array<string | number>>) {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };
  const csv = '\uFEFF' + [columns.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function downloadPrintablePdf(title: string, columns: string[], rows: Array<Array<string | number>>) {
  const win = window.open('', '_blank', 'width=960,height=720');
  if (!win) return;
  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${title} - CareOrbit Analytics</title>
  <style>
    body { font-family: Arial, sans-serif; color: #0f172a; margin: 32px; }
    h1 { font-size: 20px; color: #dc2626; margin: 0 0 4px 0; }
    p { font-size: 12px; color: #64748b; margin: 0 0 20px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
    th { background: #f1f5f9; font-weight: bold; }
  </style>
</head>
<body>
  <h1>CareOrbit — ${title}</h1>
  <p>Generated on ${new Date().toLocaleString()}</p>
  <table>
    <thead><tr>${columns.map((c) => `<th>${c}</th>`).join('')}</tr></thead>
    <tbody>
      ${rows.map((r) => `<tr>${r.map((cell) => `<td>${String(cell ?? '—')}</td>`).join('')}</tr>`).join('')}
    </tbody>
  </table>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;
  win.document.open();
  win.document.write(html);
  win.document.close();
}

export const AnalyticsReportsPage: React.FC = () => {
  const { showToast } = useAdmin();

  const [activeReport, setActiveReport] = useState<ReportKey>('agency_registration');
  const [reports, setReports] = useState<any>(null);
  const [agencies, setAgencies] = useState<AdminAgency[]>([]);
  const [plans, setPlans] = useState<AdminSubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [agencyFilter, setAgencyFilter] = useState('all');
  const [planFilter, setPlanFilter] = useState('all');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [repRes, agRes, plRes] = await Promise.all([
        adminApi.getAnalyticsReports({
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          agencyId: agencyFilter,
          planId: planFilter,
        }),
        adminApi.getAgencies().catch(() => ({ success: true, agencies: [] as AdminAgency[] })),
        adminApi.getSubscriptionPlans().catch(() => ({ success: true, plans: [] as AdminSubscriptionPlan[] })),
      ]);
      if (repRes.success) setReports(repRes.reports || null);
      if (agRes.success && (agRes.agencies || []).length > 0) setAgencies(agRes.agencies || []);
      if (plRes.success && (plRes.plans || []).length > 0) setPlans(plRes.plans || []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load analytics reports', 'error');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, agencyFilter, planFilter, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeMeta = REPORT_CATALOG.find((r) => r.key === activeReport) || REPORT_CATALOG[0];

  const tableData = useMemo((): { columns: string[]; rows: Array<Array<string | number>> } => {
    if (!reports) return { columns: [], rows: [] };
    switch (activeReport) {
      case 'agency_registration':
        return {
          columns: ['Agency Name', 'Code', 'Status', 'Registered On'],
          rows: (reports.agencyRegistration || []).map((r: any) => [
            r.name,
            r.code,
            r.is_active ? 'Active' : 'Inactive',
            formatDate(r.created_at),
          ]),
        };
      case 'active_inactive_agency':
        return {
          columns: ['Agency Status', 'Agency Count'],
          rows: (reports.agencyStatusBreakdown || []).map((r: any) => [
            String(r.status || '').toUpperCase(),
            r.count,
          ]),
        };
      case 'user_growth':
        return {
          columns: ['Month', 'New Users', 'Active Users'],
          rows: (reports.userGrowth || []).map((r: any) => [r.month, r.new_users, r.active_users]),
        };
      case 'subscription':
        return {
          columns: ['Agency', 'Plan', 'Status', 'Start Date', 'Expiry Date'],
          rows: (reports.subscriptions || []).map((r: any) => [
            r.agency_name,
            r.plan_name || '—',
            r.status,
            formatDate(r.starts_at),
            formatDate(r.ends_at),
          ]),
        };
      case 'monthly_revenue':
        return {
          columns: ['Month', 'Collected Revenue (USD)', 'Transactions'],
          rows: (reports.monthlyRevenue || []).map((r: any) => [
            r.month,
            Number(r.revenue || 0).toFixed(2),
            r.transactions_count,
          ]),
        };
      case 'plan_wise_subscription':
        return {
          columns: ['Plan Name', 'Monthly Price', 'Active', 'Trial', 'Total Subscribers'],
          rows: (reports.planWiseSubscriptions || []).map((r: any) => [
            r.plan_name,
            `$${Number(r.monthly_price || 0).toFixed(2)}`,
            r.active_count,
            r.trial_count,
            r.total_count,
          ]),
        };
      case 'subscription_expiry':
        return {
          columns: ['Agency', 'Plan', 'Status', 'Expiry Date'],
          rows: (reports.subscriptionExpiry || []).map((r: any) => [
            r.agency_name,
            r.plan_name || '—',
            r.status,
            formatDate(r.ends_at),
          ]),
        };
      case 'panel_usage':
        return {
          columns: ['Agency', 'Code', 'Enabled Panels', 'Active Users'],
          rows: (reports.panelUsage || []).map((r: any) => [
            r.agency_name,
            r.code,
            Array.isArray(r.panel_access) ? r.panel_access.join(', ') : 'central, home_health',
            r.active_users,
          ]),
        };
      case 'payment':
        return {
          columns: ['Transaction ID', 'Agency', 'Plan', 'Amount', 'Currency', 'Status', 'Date'],
          rows: (reports.payments || []).map((r: any) => [
            r.transaction_id,
            r.agency_name,
            r.plan_name || '—',
            Number(r.amount || 0).toFixed(2),
            r.currency,
            r.status,
            formatDate(r.payment_date),
          ]),
        };
      case 'website_inquiry':
        return {
          columns: ['Contact', 'Company', 'Email', 'Country', 'State', 'Status', 'Date'],
          rows: (reports.websiteInquiries || []).map((r: any) => [
            `${r.first_name} ${r.last_name}`,
            r.company_name,
            r.email,
            r.country,
            r.state,
            r.status,
            formatDate(r.created_at),
          ]),
        };
      case 'demo_conversion': {
        const dc = reports.demoConversion || {};
        return {
          columns: ['Funnel Stage', 'Count'],
          rows: [
            ['Total Website Inquiries', dc.total_inquiries ?? 0],
            ['New Inquiries', dc.new_inquiries ?? 0],
            ['Demos Scheduled', dc.demos_scheduled ?? 0],
            ['Demos Completed', dc.demos_completed ?? 0],
            ['Converted to Agency', dc.converted ?? 0],
            ['Lost Inquiries', dc.lost ?? 0],
            ['Conversion Rate (%)', `${dc.conversion_rate ?? 0}%`],
          ],
        };
      }
      case 'sales_performance':
        return {
          columns: ['Sales Executive', 'Assigned', 'Demos Scheduled', 'Demos Completed', 'Converted', 'Lost'],
          rows: (reports.salesPerformance || []).map((r: any) => [
            r.executive_name,
            r.assigned_inquiries,
            r.demos_scheduled,
            r.demos_completed,
            r.converted_count,
            r.lost_count,
          ]),
        };
      default:
        return { columns: [], rows: [] };
    }
  }, [reports, activeReport]);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-rose-700 text-white flex items-center justify-center shadow-md shadow-rose-500/20 shrink-0">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Analytics & Reports
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Platform-wide operational, revenue, subscription, panel usage, and sales conversion reports.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            disabled={tableData.rows.length === 0}
            onClick={() => {
              exportCsvToExcel(activeReport, tableData.columns, tableData.rows);
              showToast(`Exported ${activeMeta.title} to Excel (CSV)`, 'success');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export to Excel
          </button>
          <button
            type="button"
            disabled={tableData.rows.length === 0}
            onClick={() => downloadPrintablePdf(activeMeta.title, tableData.columns, tableData.rows)}
            className="inline-flex items-center gap-2 rounded-xl bg-crimson-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-crimson-700 disabled:opacity-50"
          >
            <FileDown className="h-3.5 w-3.5" />
            Download PDF
          </button>
        </div>
      </div>

      {/* Global Report Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800">
        <div className="flex items-center gap-2">
          <label className="text-[11px] font-semibold text-slate-500">From</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-[11px] font-semibold text-slate-500">To</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
          />
        </div>
        <select
          value={agencyFilter}
          onChange={(e) => setAgencyFilter(e.target.value)}
          aria-label="Filter by Agency"
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
        >
          <option value="all">All Agencies</option>
          {agencies.map((ag) => (
            <option key={ag.id} value={ag.id}>
              {ag.display_name || ag.name}
            </option>
          ))}
        </select>
        <select
          value={planFilter}
          onChange={(e) => setPlanFilter(e.target.value)}
          aria-label="Filter by Plan"
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
        >
          <option value="all">All Subscription Plans</option>
          {plans.map((pl) => (
            <option key={pl.id} value={pl.id}>
              {pl.name}
            </option>
          ))}
        </select>
        {(startDate || endDate || agencyFilter !== 'all' || planFilter !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setStartDate('');
              setEndDate('');
              setAgencyFilter('all');
              setPlanFilter('all');
            }}
            className="rounded-lg px-2.5 py-1 text-xs font-semibold text-crimson-600 hover:bg-crimson-50"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Main Split Layout: 12 Reports Selector + Report Data View */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Report Selector */}
        <div className="space-y-1.5 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 lg:col-span-4">
          <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Platform Reports (12)
          </p>
          {REPORT_CATALOG.map((item) => {
            const Icon = item.icon;
            const selected = activeReport === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveReport(item.key)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                  selected
                    ? 'bg-crimson-600 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-charcoal-750'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${selected ? 'text-white' : 'text-crimson-600'}`} />
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold">{item.title}</div>
                  <div className={`truncate text-[10px] ${selected ? 'text-white/80' : 'text-slate-400'}`}>
                    {item.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Report Table & Summary */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 lg:col-span-8">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-charcoal-700">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">{activeMeta.title}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeMeta.subtitle} • {tableData.rows.length} record{tableData.rows.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="flex flex-1 items-center justify-center py-20 text-sm text-slate-500">
              <RefreshCw className="mr-2 h-4 w-4 animate-spin text-crimson-600" />
              Generating live report from PostgreSQL...
            </div>
          ) : tableData.rows.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-20 text-sm text-slate-500">
              No records available for the selected filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-charcoal-700 dark:bg-charcoal-750 dark:text-slate-300">
                    {tableData.columns.map((col) => (
                      <th key={col} className="px-4 py-3">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-charcoal-700">
                  {tableData.rows.map((row, idx) => (
                    <tr key={idx} className="transition hover:bg-slate-50/70 dark:hover:bg-charcoal-750/50">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-4 py-3 text-slate-700 dark:text-slate-200">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
