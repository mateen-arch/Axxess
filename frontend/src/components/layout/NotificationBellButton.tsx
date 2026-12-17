import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  Mail,
  MessageSquare,
  Calendar,
  UserPlus,
  FileText,
  CheckCheck,
  X,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';

interface DynamicNotificationItem {
  id: string;
  category: 'message' | 'chat' | 'schedule' | 'intake' | 'order';
  title: string;
  description: string;
  timestamp: string;
  isUnread: boolean;
  onSelect: () => void;
  onDismiss: () => void;
}

export const NotificationBellButton: React.FC = () => {
  const {
    authUser,
    messages,
    conversations,
    unassignedVisits,
    referrals,
    orders,
    patients,
    markMessageRead,
    markConversationRead,
    setSelectedMessage,
    setCurrentWebsite,
    setActiveNavTab,
    setHomeHealthTab,
    setHomeCareTab,
    setConnectModule,
    setActiveConversationId,
    currentWebsite,
  } = useHealthcare();

  const [isOpen, setIsOpen] = useState(false);
  const [filterTab, setFilterTab] = useState<'all' | 'unread'>('all');
  const [popoverPos, setPopoverPos] = useState<{ top: number; right: number }>({ top: 56, right: 56 });
  const storageKey = `careorbit_dismissed_notifs_${authUser?.id || 'default'}`;

  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      setDismissedIds(saved ? JSON.parse(saved) : []);
    } catch {
      setDismissedIds([]);
    }
  }, [storageKey]);

  const dismissLocalId = (id: string) => {
    setDismissedIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        buttonRef.current &&
        !buttonRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const notifications = useMemo<DynamicNotificationItem[]>(() => {
    const items: DynamicNotificationItem[] = [];

    // 1. Care Messages (Inbox)
    (messages || [])
      .filter((m: any) => (m.folder || 'inbox') === 'inbox' && !dismissedIds.includes(`msg-${m.id}`))
      .slice(0, 8)
      .forEach((m: any) => {
        const unread = !m.isRead;
        items.push({
          id: `msg-${m.id}`,
          category: 'message',
          title: m.senderName ? `New message from ${m.senderName}` : 'Care Team Message',
          description: m.subject || m.snippet || 'Click to open message details.',
          timestamp: m.date || 'Recent',
          isUnread: unread,
          onSelect: () => {
            if (unread) void markMessageRead(m.id);
            if (currentWebsite === 'home_care') {
              setHomeCareTab('my-messages');
            } else if (currentWebsite === 'home_health') {
              setHomeHealthTab('my-messages');
            } else {
              setSelectedMessage(m);
            }
            setIsOpen(false);
          },
          onDismiss: () => {
            if (unread) void markMessageRead(m.id);
            dismissLocalId(`msg-${m.id}`);
          },
        });
      });

    // 2. Connect Conversations with unread messages
    (conversations || [])
      .filter((c: any) => (c.unreadCount || 0) > 0 && !dismissedIds.includes(`conv-${c.id}`))
      .slice(0, 5)
      .forEach((c: any) => {
        items.push({
          id: `conv-${c.id}`,
          category: 'chat',
          title: `${c.title} (${c.unreadCount} unread)`,
          description: c.lastMessage || c.subtitle || 'Unread secure chat activity.',
          timestamp: c.lastTimestamp || 'Active',
          isUnread: true,
          onSelect: () => {
            void markConversationRead(c.id);
            setActiveConversationId(c.id);
            setConnectModule('connect');
            setCurrentWebsite('connect');
            setIsOpen(false);
          },
          onDismiss: () => {
            void markConversationRead(c.id);
            dismissLocalId(`conv-${c.id}`);
          },
        });
      });

    // 3. Unassigned Visits awaiting dispatch
    (unassignedVisits || [])
      .filter((v: any) => !dismissedIds.includes(`uv-${v.id}`))
      .slice(0, 5)
      .forEach((v: any) => {
        items.push({
          id: `uv-${v.id}`,
          category: 'schedule',
          title: `Unassigned Visit: ${v.patientName || 'Patient'}`,
          description: `${v.task || 'Clinical Visit'}${v.scheduledDate ? ` • Due ${v.scheduledDate}` : ''}`,
          timestamp: v.scheduledDate || 'Needs assignment',
          isUnread: true,
          onSelect: () => {
            dismissLocalId(`uv-${v.id}`);
            if (currentWebsite === 'home_care') {
              setHomeCareTab('unassigned-shifts');
            } else if (currentWebsite === 'home_health') {
              setHomeHealthTab('schedule-unassigned-visits');
            } else {
              setCurrentWebsite('central');
              setActiveNavTab('schedule');
            }
            setIsOpen(false);
          },
          onDismiss: () => dismissLocalId(`uv-${v.id}`),
        });
      });

    // 4. Pending Patient Admissions & Referrals
    (patients || [])
      .filter(
        (p: any) =>
          ['pending', 'pending admission', 'pending_admission'].includes(String(p.status || '').toLowerCase()) &&
          !dismissedIds.includes(`pat-pend-${p.id}`)
      )
      .slice(0, 4)
      .forEach((p: any) => {
        const isHomeCare = String(p.serviceLine || '').toLowerCase() === 'home_care';
        items.push({
          id: `pat-pend-${p.id}`,
          category: 'intake',
          title: `Pending Admission: ${p.firstName || ''} ${p.lastName || ''}`.trim(),
          description: `MRN #${p.mrn || '—'} • ${isHomeCare ? 'Home Care' : 'Home Health'} admission awaiting review`,
          timestamp: p.admissionDate || 'Pending',
          isUnread: true,
          onSelect: () => {
            dismissLocalId(`pat-pend-${p.id}`);
            if (isHomeCare) {
              setCurrentWebsite('home_care');
              setHomeCareTab('pending-admissions');
            } else {
              setCurrentWebsite('home_health');
              setHomeHealthTab('pending-admissions');
            }
            setIsOpen(false);
          },
          onDismiss: () => dismissLocalId(`pat-pend-${p.id}`),
        });
      });

    (referrals || [])
      .filter(
        (r: any) =>
          ['new', 'pending', 'in_review'].includes(String(r.status || 'new').toLowerCase()) &&
          !dismissedIds.includes(`ref-${r.id}`)
      )
      .slice(0, 4)
      .forEach((r: any) => {
        items.push({
          id: `ref-${r.id}`,
          category: 'intake',
          title: `New Referral: ${r.patientName || `${r.firstName || ''} ${r.lastName || ''}`.trim() || 'Referral'}`,
          description: `${r.referralSource || 'Intake pipeline'} • ${r.serviceRequested || 'Clinical evaluation'}`,
          timestamp: r.referralDate || 'Intake',
          isUnread: true,
          onSelect: () => {
            dismissLocalId(`ref-${r.id}`);
            setCurrentWebsite('central');
            setActiveNavTab('intake');
            setIsOpen(false);
          },
          onDismiss: () => dismissLocalId(`ref-${r.id}`),
        });
      });

    // 5. Orders Pending Signature
    (orders || [])
      .filter(
        (o: any) =>
          String(o.status || '').toLowerCase().includes('pending') && !dismissedIds.includes(`ord-${o.id}`)
      )
      .slice(0, 4)
      .forEach((o: any) => {
        items.push({
          id: `ord-${o.id}`,
          category: 'order',
          title: `Order Pending Signature: ${o.patientName || 'Patient'}`,
          description: `${o.summaryTitle || o.orderType || 'Physician Order'} • ${o.attendingPhysician || ''}`.trim(),
          timestamp: o.effectiveDate || o.date || 'Pending',
          isUnread: true,
          onSelect: () => {
            dismissLocalId(`ord-${o.id}`);
            setCurrentWebsite('home_health');
            setHomeHealthTab('orders-pending-md-signature');
            setIsOpen(false);
          },
          onDismiss: () => dismissLocalId(`ord-${o.id}`),
        });
      });

    return items;
  }, [
    messages,
    conversations,
    unassignedVisits,
    patients,
    referrals,
    orders,
    dismissedIds,
    currentWebsite,
    markMessageRead,
    markConversationRead,
    setSelectedMessage,
    setCurrentWebsite,
    setActiveNavTab,
    setHomeHealthTab,
    setHomeCareTab,
    setConnectModule,
    setActiveConversationId,
  ]);

  const unreadItems = useMemo(() => notifications.filter((n) => n.isUnread), [notifications]);
  const displayedItems = filterTab === 'unread' ? unreadItems : notifications;

  const handleMarkAllRead = () => {
    notifications.forEach((n) => n.onDismiss());
  };

  const renderIcon = (category: DynamicNotificationItem['category']) => {
    switch (category) {
      case 'message':
        return (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
            <Mail size={15} />
          </span>
        );
      case 'chat':
        return (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400">
            <MessageSquare size={15} />
          </span>
        );
      case 'schedule':
        return (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
            <Calendar size={15} />
          </span>
        );
      case 'intake':
        return (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
            <UserPlus size={15} />
          </span>
        );
      case 'order':
        return (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-400">
            <FileText size={15} />
          </span>
        );
    }
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          if (!isOpen && buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect();
            setPopoverPos({
              top: rect.bottom + 8,
              right: Math.max(8, window.innerWidth - rect.right),
            });
          }
          setIsOpen((prev) => !prev);
        }}
        className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-pearl-200 bg-pearl-100 text-slate-700 shadow-2xs transition hover:border-rose-300 hover:text-rose-600 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 dark:hover:text-rose-400 cursor-pointer"
        title={`${unreadItems.length} Unread Notifications`}
        aria-label="Notifications"
        aria-expanded={isOpen}
      >
        <Bell size={16} className="stroke-[2.2]" />
        {unreadItems.length > 0 && (
          <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[9px] font-black text-white ring-2 ring-white dark:ring-charcoal-900">
            {unreadItems.length > 99 ? '99+' : unreadItems.length}
          </span>
        )}
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ top: `${popoverPos.top}px`, right: `${popoverPos.right}px` }}
            className="fixed z-[9999] flex w-[360px] max-w-[calc(100vw-16px)] flex-col overflow-hidden rounded-2xl border border-pearl-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-900"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-pearl-200 bg-pearl-50/80 px-4 py-3 dark:border-charcoal-800 dark:bg-charcoal-850">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">Notifications</h3>
                {unreadItems.length > 0 && (
                  <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-black text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                    {unreadItems.length} new
                  </span>
                )}
              </div>
              {unreadItems.length > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-rose-700 dark:text-rose-400 cursor-pointer"
                >
                  <CheckCheck size={13} />
                  <span>Mark all read</span>
                </button>
              )}
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1 border-b border-pearl-100 px-3 py-1.5 text-[11px] font-bold dark:border-charcoal-800">
              <button
                type="button"
                onClick={() => setFilterTab('all')}
                className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                  filterTab === 'all'
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                All ({notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('unread')}
                className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                  filterTab === 'unread'
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Unread ({unreadItems.length})
              </button>
            </div>

            {/* Notification List */}
            <div className="max-h-[380px] divide-y divide-pearl-100 overflow-y-auto dark:divide-charcoal-800">
              {displayedItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                  <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-pearl-100 text-slate-400 dark:bg-charcoal-800">
                    <Bell size={18} />
                  </div>
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">You&apos;re all caught up</p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    No {filterTab === 'unread' ? 'unread ' : ''}notifications right now.
                  </p>
                </div>
              ) : (
                displayedItems.map((item) => (
                  <div
                    key={item.id}
                    onClick={item.onSelect}
                    className={`group relative flex items-start gap-3 px-4 py-3 transition cursor-pointer hover:bg-pearl-50 dark:hover:bg-charcoal-800/70 ${
                      item.isUnread ? 'bg-rose-50/25 dark:bg-rose-950/10' : ''
                    }`}
                  >
                    {renderIcon(item.category)}
                    <div className="min-w-0 flex-1 pr-5">
                      <div className="flex items-center gap-1.5">
                        {item.isUnread && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-600" />}
                        <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{item.title}</p>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                        {item.description}
                      </p>
                      <span className="mt-1 block font-mono text-[10px] text-slate-400">{item.timestamp}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        item.onDismiss();
                      }}
                      title="Dismiss notification"
                      aria-label="Dismiss notification"
                      className="absolute right-3 top-3 rounded-md p-1 text-slate-400 opacity-0 transition hover:bg-pearl-200 hover:text-slate-700 group-hover:opacity-100 dark:hover:bg-charcoal-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
