import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LifeBuoy,
  Search,
  RefreshCw,
  MessageSquare,
  CheckCircle2,
  Clock,
  AlertCircle,
  Lock,
  Send,
  Paperclip,
  X,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdmin } from '../context/AdminContext';
import {
  AdminAgency,
  AdminSupportAssignee,
  AdminSupportReply,
  AdminSupportTicket,
  TicketPriority,
  TicketStatus,
} from '../types/admin';

const TICKET_STATUS_META: Record<TicketStatus, { label: string; badgeClass: string }> = {
  open: {
    label: 'Open',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300',
  },
  in_progress: {
    label: 'In Progress',
    badgeClass: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-300',
  },
  waiting_for_response: {
    label: 'Waiting for Response',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300',
  },
  resolved: {
    label: 'Resolved',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
  closed: {
    label: 'Closed',
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-600 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-300',
  },
};

const PRIORITY_BADGE: Record<TicketPriority, string> = {
  low: 'bg-slate-100 text-slate-600 dark:bg-charcoal-750 dark:text-slate-300',
  normal: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
  high: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  urgent: 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
};

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export const SupportTicketsPage: React.FC = () => {
  const { showToast } = useAdmin();

  const [tickets, setTickets] = useState<AdminSupportTicket[]>([]);
  const [assignees, setAssignees] = useState<AdminSupportAssignee[]>([]);
  const [agencies, setAgencies] = useState<AdminAgency[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TicketStatus>('all');
  const [agencyFilter, setAgencyFilter] = useState('all');

  // Detail Modal
  const [activeTicket, setActiveTicket] = useState<AdminSupportTicket | null>(null);
  const [replies, setReplies] = useState<AdminSupportReply[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const [ticketForm, setTicketForm] = useState({
    status: 'open' as TicketStatus,
    priority: 'normal' as TicketPriority,
    assignedTo: '',
    resolution: '',
  });
  const [replyMode, setReplyMode] = useState<'reply' | 'internal'>('reply');
  const [replyBody, setReplyBody] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [tRes, aRes, agRes] = await Promise.all([
        adminApi.getSupportTickets({
          search: search.trim() || undefined,
          status: statusFilter,
          agencyId: agencyFilter,
        }),
        adminApi.getSupportAssignees().catch(() => ({ success: true, assignees: [] as AdminSupportAssignee[] })),
        adminApi.getAgencies().catch(() => ({ success: true, agencies: [] as AdminAgency[] })),
      ]);
      if (tRes.success) setTickets(tRes.tickets || []);
      if (aRes.success) setAssignees(aRes.assignees || []);
      if (agRes.success && (agRes.agencies || []).length > 0) setAgencies(agRes.agencies || []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load support tickets', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, agencyFilter, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const open = tickets.filter((t) => t.status === 'open').length;
    const inProgress = tickets.filter((t) => t.status === 'in_progress').length;
    const waiting = tickets.filter((t) => t.status === 'waiting_for_response').length;
    const resolvedClosed = tickets.filter((t) => t.status === 'resolved' || t.status === 'closed').length;
    return { open, inProgress, waiting, resolvedClosed };
  }, [tickets]);

  const openTicketModal = async (ticket: AdminSupportTicket) => {
    setActiveTicket(ticket);
    setTicketForm({
      status: ticket.status,
      priority: ticket.priority,
      assignedTo: ticket.assigned_to || '',
      resolution: ticket.resolution || '',
    });
    setReplyBody('');
    setReplyMode('reply');
    setReplies([]);
    try {
      setDetailLoading(true);
      const res = await adminApi.getSupportTicketDetail(ticket.id);
      if (res.success) {
        setActiveTicket(res.ticket);
        setTicketForm({
          status: res.ticket.status,
          priority: res.ticket.priority,
          assignedTo: res.ticket.assigned_to || '',
          resolution: res.ticket.resolution || '',
        });
        setReplies(res.replies || []);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to load ticket details', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSaveTicketChanges = async () => {
    if (!activeTicket) return;
    try {
      setSaving(true);
      await adminApi.updateSupportTicket(activeTicket.id, {
        status: ticketForm.status,
        priority: ticketForm.priority,
        assignedTo: ticketForm.assignedTo || null,
        resolution: ticketForm.resolution,
      });
      showToast('Ticket updated', 'success');
      await loadData();
      const detail = await adminApi.getSupportTicketDetail(activeTicket.id);
      if (detail.success) {
        setActiveTicket(detail.ticket);
        setReplies(detail.replies || []);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to update ticket', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyBody.trim()) return;
    try {
      setSaving(true);
      await adminApi.updateSupportTicket(activeTicket.id, {
        ...(replyMode === 'internal'
          ? { internalNote: replyBody.trim() }
          : { reply: replyBody.trim() }),
      });
      setReplyBody('');
      showToast(replyMode === 'internal' ? 'Internal note added' : 'Reply sent to agency', 'success');
      const detail = await adminApi.getSupportTicketDetail(activeTicket.id);
      if (detail.success) {
        setActiveTicket(detail.ticket);
        setReplies(detail.replies || []);
      }
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to post reply', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCloseTicket = async (ticket: AdminSupportTicket) => {
    try {
      setSaving(true);
      await adminApi.updateSupportTicket(ticket.id, { status: 'closed' });
      showToast(`Closed ticket TKT-${ticket.id.slice(0, 6).toUpperCase()}`, 'info');
      if (activeTicket?.id === ticket.id) setActiveTicket(null);
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to close ticket', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-rose-700 text-white flex items-center justify-center shadow-md shadow-rose-500/20 shrink-0">
            <LifeBuoy className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Support Tickets
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Manage agency support requests, assign support specialists, track SLAs, and record resolutions.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200 sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Open Tickets', value: stats.open, icon: AlertCircle, tone: 'text-rose-600 bg-rose-50 dark:bg-rose-950/40' },
          { label: 'In Progress', value: stats.inProgress, icon: Clock, tone: 'text-sky-600 bg-sky-50 dark:bg-sky-950/40' },
          { label: 'Waiting for Response', value: stats.waiting, icon: MessageSquare, tone: 'text-amber-600 bg-amber-50 dark:bg-amber-950/40' },
          { label: 'Resolved / Closed', value: stats.resolvedClosed, icon: CheckCircle2, tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40' },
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

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket subject, description, or agency..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
            />
          </div>
          <select
            value={agencyFilter}
            onChange={(e) => setAgencyFilter(e.target.value)}
            aria-label="Filter by Agency"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white sm:w-60"
          >
            <option value="all">All Agencies</option>
            {agencies.map((ag) => (
              <option key={ag.id} value={ag.id}>
                {ag.display_name || ag.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-charcoal-700">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              statusFilter === 'all' ? 'bg-crimson-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-charcoal-750 dark:text-slate-300'
            }`}
          >
            All
          </button>
          {(Object.keys(TICKET_STATUS_META) as TicketStatus[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === st ? 'bg-crimson-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-charcoal-750 dark:text-slate-300'
              }`}
            >
              {TICKET_STATUS_META[st].label}
            </button>
          ))}
        </div>
      </div>

      {/* Tickets Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <RefreshCw className="mr-2 h-4 w-4 animate-spin text-crimson-600" />
            Loading support tickets from PostgreSQL...
          </div>
        ) : tickets.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
            No support tickets found for the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-charcoal-700 dark:bg-charcoal-750 dark:text-slate-300">
                  <th className="px-4 py-3">Ticket ID</th>
                  <th className="px-4 py-3">Agency Name</th>
                  <th className="px-4 py-3">Created By</th>
                  <th className="px-4 py-3">Subject & Category</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Assigned Member</th>
                  <th className="px-4 py-3">Created Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-charcoal-700">
                {tickets.map((t) => {
                  const meta = TICKET_STATUS_META[t.status] || TICKET_STATUS_META.open;
                  return (
                    <tr key={t.id} className="transition hover:bg-slate-50/70 dark:hover:bg-charcoal-750/50">
                      <td className="px-4 py-3 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        TKT-{t.id.slice(0, 6).toUpperCase()}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">{t.agency_name}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{t.created_by || 'Agency Admin'}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 dark:text-white">{t.subject}</div>
                        <div className="text-[10px] text-slate-400">{t.category}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${PRIORITY_BADGE[t.priority] || PRIORITY_BADGE.normal}`}>
                          {t.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {t.assigned_support_member ? (
                          <span className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-slate-200">
                            <UserCheck className="h-3.5 w-3.5 text-indigo-500" />
                            {t.assigned_support_member}
                          </span>
                        ) : (
                          <span className="italic text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatDate(t.created_at)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void openTicketModal(t)}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 dark:bg-crimson-600 dark:hover:bg-crimson-700"
                          >
                            <MessageSquare className="h-3 w-3" />
                            Open ({t.reply_count || 0})
                          </button>
                          {t.status !== 'closed' && (
                            <button
                              type="button"
                              onClick={() => void handleCloseTicket(t)}
                              title="Close Ticket"
                              className="rounded-lg border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 dark:border-charcoal-600 dark:text-slate-300"
                            >
                              <XCircle className="h-3.5 w-3.5" />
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

      {/* Ticket Detail & Conversation Modal */}
      {activeTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="animate-scaleIn flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-800">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-charcoal-700">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  TKT-{activeTicket.id.slice(0, 6).toUpperCase()}: {activeTicket.subject}
                </h2>
                <p className="text-xs text-slate-500">
                  {activeTicket.agency_name} • {activeTicket.category} • Created {formatDateTime(activeTicket.created_at)}
                </p>
              </div>
              <button type="button" onClick={() => setActiveTicket(null)} className="rounded-lg p-1.5 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-6 lg:grid-cols-12">
              {/* Left: Description, Attachments, Conversation */}
              <div className="space-y-4 lg:col-span-7">
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-charcoal-700 dark:bg-charcoal-750">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Issue Description</p>
                  <p className="mt-1.5 whitespace-pre-wrap text-xs text-slate-800 dark:text-slate-100">
                    {activeTicket.description || 'No description provided.'}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 p-4 dark:border-charcoal-700">
                  <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Paperclip className="h-3.5 w-3.5" />
                    Attachments
                  </p>
                  {Array.isArray(activeTicket.attachments) && activeTicket.attachments.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {activeTicket.attachments.map((att, idx) => (
                        <a
                          key={idx}
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-sky-600 hover:underline"
                        >
                          {att.name}
                        </a>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1.5 text-xs text-slate-400">No attachments uploaded.</p>
                  )}
                </div>

                {/* Replies & Internal Notes */}
                <div className="rounded-2xl border border-slate-200 p-4 dark:border-charcoal-700">
                  <p className="mb-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Conversation & Internal Notes ({replies.length})
                  </p>
                  {detailLoading ? (
                    <p className="py-6 text-center text-xs text-slate-400">Loading replies...</p>
                  ) : replies.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">No replies recorded yet.</p>
                  ) : (
                    <div className="max-h-60 space-y-2.5 overflow-y-auto pr-1">
                      {replies.map((rep) => (
                        <div
                          key={rep.id}
                          className={`rounded-xl border p-3 text-xs ${
                            rep.internal
                              ? 'border-amber-200 bg-amber-50/70 dark:border-amber-900/40 dark:bg-amber-950/30'
                              : 'border-slate-100 bg-slate-50 dark:border-charcoal-700 dark:bg-charcoal-750'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900 dark:text-white">{rep.author_name}</span>
                            <div className="flex items-center gap-2">
                              {rep.internal && (
                                <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                  <Lock className="h-2.5 w-2.5" />
                                  Internal Note
                                </span>
                              )}
                              <span className="text-[10px] text-slate-400">{formatDateTime(rep.created_at)}</span>
                            </div>
                          </div>
                          <p className="mt-1.5 whitespace-pre-wrap text-slate-700 dark:text-slate-200">{rep.body}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Post Reply / Internal Note */}
                  <form onSubmit={handleSendReply} className="mt-4 space-y-2.5 border-t border-slate-100 pt-3 dark:border-charcoal-700">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setReplyMode('reply')}
                        className={`rounded-lg px-3 py-1 text-[11px] font-semibold ${
                          replyMode === 'reply' ? 'bg-crimson-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-charcoal-750 dark:text-slate-300'
                        }`}
                      >
                        Public Reply
                      </button>
                      <button
                        type="button"
                        onClick={() => setReplyMode('internal')}
                        className={`rounded-lg px-3 py-1 text-[11px] font-semibold ${
                          replyMode === 'internal' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-charcoal-750 dark:text-slate-300'
                        }`}
                      >
                        Internal Support Note
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      placeholder={
                        replyMode === 'internal'
                          ? 'Add an internal note visible only to the platform support team...'
                          : 'Write a reply to the agency...'
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={saving || !replyBody.trim()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-crimson-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-crimson-700 disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {replyMode === 'internal' ? 'Save Internal Note' : 'Send Reply'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>

              {/* Right: Controls & Resolution */}
              <div className="space-y-4 lg:col-span-5">
                <div className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-charcoal-700">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Ticket Controls</h3>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Ticket Status</label>
                    <select
                      value={ticketForm.status}
                      onChange={(e) => setTicketForm((p) => ({ ...p, status: e.target.value as TicketStatus }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    >
                      {(Object.keys(TICKET_STATUS_META) as TicketStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {TICKET_STATUS_META[st].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Priority</label>
                    <select
                      value={ticketForm.priority}
                      onChange={(e) => setTicketForm((p) => ({ ...p, priority: e.target.value as TicketPriority }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    >
                      <option value="low">Low</option>
                      <option value="normal">Normal</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Assigned Support Member</label>
                    <select
                      value={ticketForm.assignedTo}
                      onChange={(e) => setTicketForm((p) => ({ ...p, assignedTo: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    >
                      <option value="">Unassigned</option>
                      {assignees.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.full_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Resolution Details</label>
                    <textarea
                      rows={3}
                      value={ticketForm.resolution}
                      onChange={(e) => setTicketForm((p) => ({ ...p, resolution: e.target.value }))}
                      placeholder="Document root cause and final resolution..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveTicketChanges()}
                    className="w-full rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-crimson-600 dark:hover:bg-crimson-700"
                  >
                    {saving ? 'Saving...' : 'Save Ticket Changes'}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4 dark:border-charcoal-700">
              {activeTicket.status !== 'closed' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleCloseTicket(activeTicket)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Close Ticket
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTicket(null)}
                className="ml-auto rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
