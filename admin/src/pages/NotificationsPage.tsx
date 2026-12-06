import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  RefreshCw,
  CheckCheck,
  MailOpen,
  Mail,
  Trash2,
  Building2,
  Globe,
  CalendarClock,
  CreditCard,
  AlertTriangle,
  DollarSign,
  LifeBuoy,
  ShieldAlert,
  History,
} from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdmin } from '../context/AdminContext';
import { AdminNotification } from '../types/admin';

const NOTIFICATION_TYPE_META: Record<
  string,
  { label: string; tone: string; icon: React.ComponentType<{ className?: string }> }
> = {
  new_agency_registration: {
    label: 'New Agency Registration',
    tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
    icon: Building2,
  },
  new_website_inquiry: {
    label: 'New Website Inquiry',
    tone: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
    icon: Globe,
  },
  demo_scheduled: {
    label: 'Demo Scheduled',
    tone: 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300',
    icon: CalendarClock,
  },
  demo_reminder: {
    label: 'Demo Reminder',
    tone: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300',
    icon: CalendarClock,
  },
  new_subscription: {
    label: 'New Subscription',
    tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
    icon: CreditCard,
  },
  subscription_expiry_alert: {
    label: 'Subscription Expiry Alert',
    tone: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
    icon: AlertTriangle,
  },
  payment_received: {
    label: 'Payment Received',
    tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
    icon: DollarSign,
  },
  payment_failed: {
    label: 'Payment Failed',
    tone: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
    icon: AlertTriangle,
  },
  new_support_ticket: {
    label: 'New Support Ticket',
    tone: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
    icon: LifeBuoy,
  },
  support_ticket_update: {
    label: 'Support Ticket Update',
    tone: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300',
    icon: LifeBuoy,
  },
  agency_suspended: {
    label: 'Agency Suspended',
    tone: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
    icon: ShieldAlert,
  },
};

function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const NotificationsPage: React.FC = () => {
  const { showToast } = useAdmin();

  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [statusTab, setStatusTab] = useState<'all' | 'unread' | 'read' | 'history'>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getNotifications({
        status: statusTab,
        type: typeFilter,
      });
      if (res.success) {
        setNotifications(res.notifications || []);
        setUnreadCount(res.unreadCount || 0);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to load notifications', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusTab, typeFilter, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleToggleRead = async (n: AdminNotification) => {
    try {
      await adminApi.updateNotification(n.id, { isRead: !n.is_read });
      showToast(n.is_read ? 'Marked as unread' : 'Marked as read', 'info');
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update notification', 'error');
    }
  };

  const handleDelete = async (n: AdminNotification) => {
    try {
      await adminApi.updateNotification(n.id, { isDeleted: true });
      showToast('Notification removed (available in History)', 'info');
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete notification', 'error');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await adminApi.markAllNotificationsRead();
      showToast('All notifications marked as read', 'success');
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to mark all as read', 'error');
    }
  };

  const stats = useMemo(() => {
    const total = notifications.length;
    const read = notifications.filter((n) => n.is_read).length;
    return { total, unread: unreadCount, read };
  }, [notifications, unreadCount]);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-rose-700 text-white flex items-center justify-center shadow-md shadow-rose-500/20 shrink-0">
            <Bell className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Notifications
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Platform-wide alerts for agency registrations, demos, subscriptions, payments, and support tickets.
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
            disabled={unreadCount === 0}
            onClick={() => void handleMarkAllRead()}
            className="inline-flex items-center gap-2 rounded-xl bg-crimson-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-crimson-700 disabled:opacity-50"
          >
            <CheckCheck className="h-4 w-4" />
            Mark All Read ({unreadCount})
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            { id: 'all', label: `All (${stats.total})` },
            { id: 'unread', label: `Unread (${stats.unread})` },
            { id: 'read', label: 'Read' },
            { id: 'history', label: 'Notification History', icon: History },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                statusTab === tab.id
                  ? 'bg-crimson-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-charcoal-750 dark:text-slate-300'
              }`}
            >
              {'icon' in tab && tab.icon && <tab.icon className="h-3.5 w-3.5" />}
              {tab.label}
            </button>
          ))}
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="Filter by Notification Type"
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white sm:w-64"
        >
          <option value="all">All Notification Types</option>
          {Object.entries(NOTIFICATION_TYPE_META).map(([key, meta]) => (
            <option key={key} value={key}>
              {meta.label}
            </option>
          ))}
        </select>
      </div>

      {/* Notifications Feed */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <RefreshCw className="mr-2 h-4 w-4 animate-spin text-crimson-600" />
            Loading notifications from PostgreSQL...
          </div>
        ) : notifications.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
            No notifications found for the current filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-charcoal-700">
            {notifications.map((n) => {
              const meta = NOTIFICATION_TYPE_META[n.type] || {
                label: n.type.replace(/_/g, ' '),
                tone: 'bg-slate-100 text-slate-700 dark:bg-charcoal-750 dark:text-slate-300',
                icon: Bell,
              };
              const Icon = meta.icon;
              return (
                <div
                  key={n.id}
                  className={`flex flex-col gap-3 px-5 py-4 transition sm:flex-row sm:items-center sm:justify-between ${
                    !n.is_read
                      ? 'bg-crimson-50/30 dark:bg-crimson-950/10'
                      : 'hover:bg-slate-50/70 dark:hover:bg-charcoal-750/40'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.tone}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</span>
                        {!n.is_read && !n.is_deleted && (
                          <span className="h-2 w-2 rounded-full bg-crimson-600" />
                        )}
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${meta.tone}`}>
                          {meta.label}
                        </span>
                        {n.is_deleted && (
                          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            Archived
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{n.body}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {n.agency_name ? `${n.agency_name} • ` : ''}
                        {formatDateTime(n.created_at)}
                      </p>
                    </div>
                  </div>

                  {!n.is_deleted && (
                    <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => void handleToggleRead(n)}
                        title={n.is_read ? 'Mark as Unread' : 'Mark as Read'}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200"
                      >
                        {n.is_read ? <Mail className="h-3.5 w-3.5" /> : <MailOpen className="h-3.5 w-3.5 text-emerald-600" />}
                        {n.is_read ? 'Unread' : 'Mark Read'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(n)}
                        title="Delete Notification"
                        className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
