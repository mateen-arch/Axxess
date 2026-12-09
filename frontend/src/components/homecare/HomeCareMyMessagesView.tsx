import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Mail,
  Plus,
  Search,
  Trash2,
  CheckCheck,
  RefreshCw,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Printer,
  Minus,
  Square,
  Maximize2,
  X,
  Send,
  Inbox,
  SendHorizontal,
  HeartPulse,
  ExternalLink,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';

interface HomeCareMessage {
  id: string;
  from?: string;
  fromName?: string;
  senderName?: string;
  to?: string;
  toName?: string;
  recipientName?: string;
  subject: string;
  body?: string;
  htmlBody?: string;
  folder?: string;
  isRead?: boolean;
  read?: boolean;
  createdAt?: string;
  sentAt?: string;
  date?: string;
}

interface HomeCareMyMessagesViewProps {
  onClose?: () => void;
}

const ITEMS_PER_PAGE = 10;

export const HomeCareMyMessagesView: React.FC<HomeCareMyMessagesViewProps> = ({ onClose }) => {
  const { authUser, organization, clinicians } = useHealthcare();

  const [folder, setFolder] = useState<'inbox' | 'sent' | 'deleted'>('inbox');
  const [messages, setMessages] = useState<HomeCareMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Window controls
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);

  // Compose modal
  const [showCompose, setShowCompose] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchMessages = useCallback(async (targetFolder: string) => {
    setLoading(true);
    try {
      const data = await api.getMessages(targetFolder);
      const list: HomeCareMessage[] = Array.isArray(data) ? data : data?.messages || [];
      setMessages(list);
      setSelectedIds([]);
      setCurrentPage(1);
      if (list.length > 0) {
        setActiveMessageId((prev) => (list.some((m) => m.id === prev) ? prev : list[0].id));
      } else {
        setActiveMessageId(null);
      }
    } catch (err) {
      console.error('Failed to fetch messages:', err);
      setMessages([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMessages(folder);
  }, [folder, fetchMessages]);

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter((m) => {
      const sender = (m.fromName || m.senderName || m.from || '').toLowerCase();
      const recipient = (m.toName || m.recipientName || m.to || '').toLowerCase();
      const subject = (m.subject || '').toLowerCase();
      const body = (m.body || '').toLowerCase();
      return sender.includes(q) || recipient.includes(q) || subject.includes(q) || body.includes(q);
    });
  }, [messages, searchQuery]);

  const totalItems = filteredMessages.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedMessages = filteredMessages.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const displayStart = totalItems === 0 ? 0 : startIndex + 1;
  const displayEnd = Math.min(startIndex + ITEMS_PER_PAGE, totalItems);

  const activeMessage = useMemo(
    () => messages.find((m) => m.id === activeMessageId) || null,
    [messages, activeMessageId]
  );

  const allPageSelected =
    paginatedMessages.length > 0 && paginatedMessages.every((m) => selectedIds.includes(m.id));

  const toggleSelectAll = () => {
    if (allPageSelected) {
      const pageIds = new Set(paginatedMessages.map((m) => m.id));
      setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...paginatedMessages.map((m) => m.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSelectMessage = async (msg: HomeCareMessage) => {
    setActiveMessageId(msg.id);
    const isRead = msg.isRead ?? msg.read ?? false;
    if (!isRead) {
      try {
        await api.markMessageRead(msg.id);
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, isRead: true, read: true } : m))
        );
      } catch (err) {
        console.error('Failed to mark message read:', err);
      }
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    try {
      await api.batchDeleteMessages(selectedIds);
      showToast(`Deleted ${selectedIds.length} message(s)`);
      await fetchMessages(folder);
    } catch (err) {
      console.error('Batch delete failed:', err);
      showToast('Failed to delete selected messages');
    }
  };

  const handleDeleteSingle = async (id: string) => {
    try {
      await api.deleteMessage(id);
      showToast('Message deleted');
      await fetchMessages(folder);
    } catch (err) {
      console.error('Delete failed:', err);
      showToast('Failed to delete message');
    }
  };

  const handleMarkSelectedRead = async () => {
    if (selectedIds.length === 0) return;
    try {
      await Promise.all(selectedIds.map((id) => api.markMessageRead(id)));
      setMessages((prev) =>
        prev.map((m) => (selectedIds.includes(m.id) ? { ...m, isRead: true, read: true } : m))
      );
      showToast(`Marked ${selectedIds.length} message(s) as read`);
      setSelectedIds([]);
    } catch (err) {
      console.error('Mark read failed:', err);
      showToast('Failed to mark messages as read');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTo.trim() || !composeSubject.trim()) return;
    setSending(true);
    try {
      await api.createMessage({
        to: composeTo.trim(),
        toName: composeTo.trim(),
        from: authUser?.email || userName,
        fromName: userName,
        subject: composeSubject.trim(),
        body: composeBody.trim(),
        folder: 'inbox',
      });
      showToast('Message sent successfully');
      setShowCompose(false);
      setComposeTo('');
      setComposeSubject('');
      setComposeBody('');
      await fetchMessages(folder);
    } catch (err) {
      console.error('Failed to send message:', err);
      showToast('Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const formatDateTime = (raw?: string) => {
    if (!raw) return '—';
    const d = new Date(raw);
    if (isNaN(d.getTime())) return raw;
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const userName =
    (authUser as any)?.fullName ||
    (authUser as any)?.name ||
    authUser?.email ||
    'User';
  const agencyName = organization?.name || 'Standards Home Care';

  return (
    <div
      className={`${
        isMaximized
          ? 'fixed inset-4 z-50'
          : 'w-full'
      } flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg overflow-hidden transition-all duration-200`}
    >
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-[60] bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-xl shadow-lg">
          {toast}
        </div>
      )}

      {/* 1. WINDOW FRAME */}
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-slate-900 to-slate-800 text-white select-none">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-rose-500/20 border border-rose-400/30 flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4 text-rose-400" />
          </div>
          <span className="text-sm font-semibold truncate">
            {userName}&apos;s Messages <span className="text-slate-400 font-normal mx-1">|</span>{' '}
            <span className="text-rose-300 font-medium">{agencyName}</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsMinimized((prev) => !prev)}
            title="Minimize"
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsMinimized(false);
              setIsMaximized((prev) => !prev);
            }}
            title={isMaximized ? 'Restore' : 'Maximize'}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
          >
            {isMaximized ? <Square className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => (onClose ? onClose() : setIsMinimized(true))}
            title="Close"
            className="p-1.5 rounded-lg hover:bg-rose-500/80 text-slate-300 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Window Body */}
      {!isMinimized && (
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[620px] flex-1 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          {/* 2. MESSAGE LIST PANE */}
          <div className="lg:col-span-5 xl:col-span-4 flex flex-col bg-slate-50/50 dark:bg-slate-900/60">
            {/* a. Actions + b. Folder & Search */}
            <div className="p-3.5 space-y-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowCompose(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Message
                </button>

                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                  {(
                    [
                      { id: 'inbox', label: 'Inbox', icon: Inbox },
                      { id: 'sent', label: 'Sent', icon: SendHorizontal },
                      { id: 'deleted', label: 'Deleted', icon: Trash2 },
                    ] as const
                  ).map((f) => {
                    const Icon = f.icon;
                    const active = folder === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFolder(f.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          active
                            ? 'bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search messages by sender or subject..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                />
              </div>

              {/* c. Bulk actions */}
              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={toggleSelectAll}
                    className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                  />
                  Select All
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleMarkSelectedRead}
                    disabled={selectedIds.length === 0}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                    Mark as Read
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkDelete}
                    disabled={selectedIds.length === 0}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-rose-600 hover:bg-rose-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            </div>

            {/* d. Message list */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-200/80 dark:divide-slate-800">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-16 text-slate-400 text-xs gap-2">
                  <RefreshCw className="w-5 h-5 animate-spin text-rose-500" />
                  Loading messages...
                </div>
              ) : paginatedMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 px-4 text-center text-slate-400 text-xs">
                  <Mail className="w-8 h-8 mb-2 opacity-40" />
                  No messages found in {folder}.
                </div>
              ) : (
                paginatedMessages.map((msg) => {
                  const isSelected = selectedIds.includes(msg.id);
                  const isActive = activeMessageId === msg.id;
                  const isRead = msg.isRead ?? msg.read ?? false;
                  const senderDisplay =
                    folder === 'sent'
                      ? msg.toName || msg.recipientName || msg.to || 'Recipient'
                      : msg.fromName || msg.senderName || msg.from || 'CareOrbit System';

                  return (
                    <div
                      key={msg.id}
                      onClick={() => handleSelectMessage(msg)}
                      className={`flex items-start gap-3 px-3.5 py-3 cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-rose-50/90 dark:bg-rose-950/30 border-l-4 border-l-rose-600'
                          : 'hover:bg-white dark:hover:bg-slate-800/60 border-l-4 border-l-transparent'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleSelectOne(msg.id)}
                        className="mt-1 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {!isRead && (
                              <span
                                className="w-2 h-2 rounded-full bg-rose-600 shrink-0"
                                title="Unread"
                              />
                            )}
                            <span
                              className={`text-xs truncate ${
                                !isRead
                                  ? 'font-bold text-slate-900 dark:text-white'
                                  : 'font-medium text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {senderDisplay}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400 shrink-0">
                            {formatDateTime(msg.sentAt || msg.createdAt || msg.date)}
                          </span>
                        </div>
                        <p
                          className={`text-xs mt-1 truncate ${
                            !isRead
                              ? 'font-semibold text-slate-800 dark:text-slate-100'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {msg.subject || '(No Subject)'}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* e. Pagination */}
            <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => fetchMessages(folder)}
                  title="Refresh"
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(1)}
                  disabled={safePage <= 1}
                  title="First"
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                >
                  <ChevronsLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  title="Previous"
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                  .slice(Math.max(0, safePage - 3), safePage + 2)
                  .map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setCurrentPage(p)}
                      className={`w-6 h-6 rounded-lg text-[11px] font-semibold ${
                        p === safePage
                          ? 'bg-rose-600 text-white'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {p}
                    </button>
                  ))}

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  title="Next"
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={safePage >= totalPages}
                  title="Last"
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                >
                  <ChevronsRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <span className="text-[11px] text-slate-500">
                Displaying items {displayStart} - {displayEnd} of {totalItems}
              </span>
            </div>
          </div>

          {/* 3. MESSAGE VIEWER PANE */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col bg-white dark:bg-slate-900">
            {activeMessage ? (
              <>
                {/* a. Toolbar */}
                <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/80">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Message Viewer
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDeleteSingle(activeMessage.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print
                    </button>
                  </div>
                </div>

                {/* b. Message details */}
                <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                  <div className="flex gap-2">
                    <span className="w-16 font-semibold text-slate-500">From:</span>
                    <span className="text-slate-800 dark:text-slate-100 font-medium">
                      {activeMessage.fromName || activeMessage.senderName || activeMessage.from || 'CareOrbit System'}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <span className="w-16 font-semibold text-slate-500">To:</span>
                    <span className="text-slate-800 dark:text-slate-100">
                      {activeMessage.toName || activeMessage.recipientName || activeMessage.to || userName}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <span className="w-16 font-semibold text-slate-500">Sent:</span>
                    <span className="text-slate-600 dark:text-slate-300">
                      {formatDateTime(activeMessage.sentAt || activeMessage.createdAt || activeMessage.date)}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <span className="w-16 font-semibold text-slate-500">Subject:</span>
                    <span className="text-slate-900 dark:text-white font-semibold">
                      {activeMessage.subject || '(No Subject)'}
                    </span>
                  </div>
                </div>

                {/* c. Message body (rendered HTML email) */}
                <div className="flex-1 overflow-y-auto p-6 bg-slate-50/40 dark:bg-slate-950/30">
                  <div className="max-w-2xl mx-auto bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                    {/* Email Header */}
                    <div className="px-6 py-5 bg-gradient-to-r from-rose-600 to-rose-500 text-white flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center">
                          <HeartPulse className="w-5 h-5 text-white" />
                        </div>
                        <span className="font-bold tracking-tight text-base">CareOrbit</span>
                      </div>
                      <span className="text-xs font-medium bg-white/15 px-3 py-1 rounded-full truncate max-w-[60%]">
                        {activeMessage.subject || 'Notification'}
                      </span>
                    </div>

                    {/* Email Content */}
                    <div className="p-6 space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        Hello {userName},
                      </p>

                      {activeMessage.htmlBody ? (
                        <div
                          className="prose prose-sm dark:prose-invert max-w-none"
                          dangerouslySetInnerHTML={{ __html: activeMessage.htmlBody }}
                        />
                      ) : (
                        <div className="whitespace-pre-wrap">
                          {activeMessage.body || 'No message content.'}
                        </div>
                      )}

                      <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                        <p className="text-slate-600 dark:text-slate-400">Best regards,</p>
                        <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                          The CareOrbit Team
                        </p>
                      </div>
                    </div>

                    {/* Email Footer */}
                    <div className="px-6 py-5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
                          <HeartPulse className="w-4 h-4 text-rose-600" />
                          CareOrbit
                        </div>
                        <a
                          href="#user-community"
                          onClick={(e) => e.preventDefault()}
                          className="inline-flex items-center gap-1 text-rose-600 hover:underline font-medium"
                        >
                          CareOrbit User Community
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>

                      <div className="flex items-center gap-3">
                        <a
                          href="https://www.linkedin.com"
                          target="_blank"
                          rel="noreferrer"
                          className="hover:text-rose-600 transition-colors font-medium"
                        >
                          LinkedIn
                        </a>
                        <a
                          href="https://www.instagram.com"
                          target="_blank"
                          rel="noreferrer"
                          className="hover:text-rose-600 transition-colors font-medium"
                        >
                          Instagram
                        </a>
                        <a
                          href="https://www.youtube.com"
                          target="_blank"
                          rel="noreferrer"
                          className="hover:text-rose-600 transition-colors font-medium"
                        >
                          YouTube
                        </a>
                        <a
                          href="https://www.facebook.com"
                          target="_blank"
                          rel="noreferrer"
                          className="hover:text-rose-600 transition-colors font-medium"
                        >
                          Facebook
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
                <Mail className="w-12 h-12 mb-3 opacity-30" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  Select a message to view
                </p>
                <p className="text-xs mt-1">
                  Choose a message from the list on the left or click New Message to compose one.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* New Message Modal */}
      {showCompose && (
        <div className="fixed inset-0 z-[70] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Send className="w-4 h-4 text-rose-600" />
                New Message
              </h3>
              <button
                type="button"
                onClick={() => setShowCompose(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSendMessage} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  To
                </label>
                <input
                  type="text"
                  required
                  list="homecare-employees-list"
                  value={composeTo}
                  onChange={(e) => setComposeTo(e.target.value)}
                  placeholder="Enter recipient name or email..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                />
                <datalist id="homecare-employees-list">
                  {(clinicians || []).map((emp: any) => (
                    <option key={emp.id} value={emp.name} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Subject
                </label>
                <input
                  type="text"
                  required
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  placeholder="Enter subject..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Message
                </label>
                <textarea
                  rows={5}
                  required
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  placeholder="Write your message..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCompose(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sending ? 'Sending...' : 'Send Message'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
