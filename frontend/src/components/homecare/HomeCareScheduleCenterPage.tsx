import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  CalendarDays,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Printer,
  RefreshCw,
  List,
  Calendar as CalendarIcon,
  ArrowUpDown,
  AlertTriangle,
  Pencil,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { ScheduleNewVisitModal } from '../schedule/ScheduleNewVisitModal';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';
import { HomeCareTaskManagerModal } from './HomeCareTaskManagerModal';
import { HomeCareListCarePeriodsModal } from './HomeCareListCarePeriodsModal';
import { HomeCareVisitLogModal } from './HomeCareVisitLogModal';
import { HomeCareEditClientModal } from './HomeCareEditClientModal';
import { HomeCareStaffPreferencesModal } from './HomeCareStaffPreferencesModal';

interface HomeCareScheduleCenterPageProps {
  onNavigate?: (tabId: string) => void;
}

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const toCalendarDate = (value: unknown) => {
  const raw = String(value || '').trim();
  const iso = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  const us = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return us ? `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}` : '';
};

const localDateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const STATUS_COLORS: Record<string, string> = {
  Scheduled: 'bg-sky-50 border-sky-200 text-sky-800',
  Completed: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  Missed: 'bg-rose-50 border-rose-200 text-rose-800',
  Unassigned: 'bg-slate-100 border-slate-300 text-slate-700',
  Returned: 'bg-amber-50 border-amber-200 text-amber-800',
  'No Access': 'bg-purple-50 border-purple-200 text-purple-800',
  Unauthorized: 'bg-red-50 border-red-300 text-red-800',
};

export const HomeCareScheduleCenterPage: React.FC<HomeCareScheduleCenterPageProps> = ({
  onNavigate,
}) => {
  const branches = useAgencyBranches();
  const { patients, clinicians, employeeVisits } = useHealthcare();

  const [selectorMode, setSelectorMode] = useState<'Client' | 'Employee'>('Client');
  const [branch, setBranch] = useState('All Branches');
  const [statusFilter, setStatusFilter] = useState('Active');
  const [typeFilter, setTypeFilter] = useState('All');
  const [payerFilter, setPayerFilter] = useState('All');
  const [tagFilter, setTagFilter] = useState('');
  const [findText, setFindText] = useState('');
  const [sortBy, setSortBy] = useState<'lastName' | 'firstName'>('lastName');
  const [sortAsc, setSortAsc] = useState(true);
  const [selectedId, setSelectedId] = useState<string>('');

  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const menuBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);
  const [viewMode, setViewMode] = useState<'Month' | 'Week' | 'Day'>('Month');
  const [showListTasks, setShowListTasks] = useState(false);
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [taskSortAsc, setTaskSortAsc] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleModalDate, setScheduleModalDate] = useState('');
  const [editingVisit, setEditingVisit] = useState<any | null>(null);
  const [comingSoonTitle, setComingSoonTitle] = useState<string | null>(null);
  const [showTaskManager, setShowTaskManager] = useState(false);
  const [showListCarePeriods, setShowListCarePeriods] = useState(false);
  const [showVisitLog, setShowVisitLog] = useState(false);
  const [showMatchCriteriaModal, setShowMatchCriteriaModal] = useState(false);
  const [showStaffPreferences, setShowStaffPreferences] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const personList = useMemo(() => {
    const q = findText.trim().toLowerCase();
    const raw = selectorMode === 'Client' ? patients || [] : clinicians || [];
    return raw
      .filter((p: any) => {
        if (selectorMode === 'Client') {
          if (!['home_care', 'home care', 'homecare'].includes(String(p.serviceLine || '').toLowerCase())) return false;
          if (branch !== 'All Branches' && (p.branch || '') !== branch) return false;
          if (statusFilter !== 'All' && String(p.status || 'Active').toLowerCase() !== statusFilter.toLowerCase()) return false;
          if (typeFilter === 'Medical' && p.clientType !== 'medical') return false;
          if (typeFilter === 'Non-Medical' && p.clientType === 'medical') return false;
          if (payerFilter !== 'All' && (p.primaryInsurance || 'Private (Self) Pay') !== payerFilter) return false;
          if (tagFilter.trim() && !String(p.tags || '').toLowerCase().includes(tagFilter.toLowerCase())) return false;
        }
        if (q) {
          const full = `${p.firstName || ''} ${p.lastName || ''} ${p.name || ''} ${p.mrn || ''}`.toLowerCase();
          if (!full.includes(q)) return false;
        }
        return true;
      })
      .sort((a: any, b: any) => {
        const va = String(a[sortBy] || a.name || '').toLowerCase();
        const vb = String(b[sortBy] || b.name || '').toLowerCase();
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      });
  }, [selectorMode, patients, clinicians, branch, statusFilter, typeFilter, payerFilter, tagFilter, findText, sortBy, sortAsc]);

  const selectedPerson: any = useMemo(() => {
    return personList.find((p: any) => String(p.id) === selectedId) || personList[0] || null;
  }, [personList, selectedId]);

  const filteredVisits = useMemo(() => {
    if (!selectedPerson) return [];
    return (employeeVisits || [])
      .filter((v: any) =>
        selectorMode === 'Client'
          ? String(v.patientId) === String(selectedPerson.id)
          : String(v.employeeId || v.clinicianId) === String(selectedPerson.id) || (v.employeeName || v.clinicianName) === selectedPerson.name
      )
      .sort((a: any, b: any) => {
        const da = toCalendarDate(a.scheduledDate || a.date || a.scheduledStart);
        const db = toCalendarDate(b.scheduledDate || b.date || b.scheduledStart);
        return taskSortAsc ? da.localeCompare(db) : db.localeCompare(da);
      });
  }, [employeeVisits, selectedPerson, selectorMode, taskSortAsc]);

  const openScheduleModal = (date = '', visit: any | null = null) => {
    setScheduleModalDate(date);
    setEditingVisit(visit);
    setScheduleModalOpen(true);
  };

  const calendarDays = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const startDate = new Date(year, month, 1 - startOffset);
    const cells: { date: Date; inMonth: boolean; iso: string }[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      cells.push({
        date: d,
        inMonth: d.getMonth() === month,
        iso: localDateKey(d),
      });
    }
    return cells;
  }, [currentDate]);

  const todayIso = localDateKey(new Date());
  const monthLabel = currentDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });

  const shiftMonth = (delta: number) => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  return (
    <div className="space-y-5 pb-12">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {toast}
        </div>
      )}

      <div className="homecare-schedule-center-screen">
      {/* Header matching Alert Center */}
      <div className="flex flex-col gap-4 rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <CalendarDays size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">Schedule Center</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage client and employee schedules, tasks, and care period calendars.
            </p>
          </div>
        </div>

        {/* 3. TOP MENU BAR */}
        <div ref={menuBarRef} className="flex flex-wrap items-center gap-1.5 text-xs">
          {/* New dropdown -> Client Task */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'new' ? null : 'new')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold hover:bg-slate-50 cursor-pointer"
            >
              New <ChevronDown className="w-3 h-3" />
            </button>
            {openMenu === 'new' && (
              <div className="absolute left-0 mt-1 w-44 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg z-30 py-1">
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    setEditingVisit(null);
                    setScheduleModalOpen(true);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-rose-50 dark:hover:bg-slate-800 font-medium cursor-pointer"
                >
                  Client Task
                </button>
              </div>
            )}
          </div>

          {/* Care Period dropdown -> New Care Period, List Care Periods */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'care-period' ? null : 'care-period')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold hover:bg-slate-50 cursor-pointer"
            >
              Care Period <ChevronDown className="w-3 h-3" />
            </button>
            {openMenu === 'care-period' && (
              <div className="absolute left-0 mt-1 w-48 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg z-30 py-1">
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    if (selectedPerson?.id) {
                      try { sessionStorage.setItem('careorbit_selected_client_id', String(selectedPerson.id)); } catch {}
                    }
                    onNavigate && onNavigate('create-care-period');
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-rose-50 dark:hover:bg-slate-800 font-medium cursor-pointer"
                >
                  New Care Period
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    if (!selectedPerson) {
                      showToast('Select a client first.');
                      return;
                    }
                    setShowListCarePeriods(true);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-rose-50 dark:hover:bg-slate-800 font-medium cursor-pointer"
                >
                  List Care Periods
                </button>
              </div>
            )}
          </div>

          {/* Task Manager */}
          <button
            type="button"
            onClick={() => {
              if (!selectedPerson) {
                showToast('Select a client first.');
                return;
              }
              setShowTaskManager(true);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold hover:bg-slate-50 cursor-pointer"
          >
            Task Manager
          </button>

          {/* Matching dropdown -> Preferences, Match Criteria */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'matching' ? null : 'matching')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold hover:bg-slate-50 cursor-pointer"
            >
              Matching <ChevronDown className="w-3 h-3" />
            </button>
            {openMenu === 'matching' && (
              <div className="absolute left-0 mt-1 w-48 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg z-30 py-1">
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    if (!selectedPerson) {
                      showToast('Please select a client first.');
                      return;
                    }
                    setShowStaffPreferences(true);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-rose-50 dark:hover:bg-slate-800 font-medium flex items-center justify-between cursor-pointer"
                >
                  <span>Preferences</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    if (!selectedPerson) {
                      showToast('Please select a client first.');
                      return;
                    }
                    setShowMatchCriteriaModal(true);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-rose-50 dark:hover:bg-slate-800 font-medium flex items-center justify-between cursor-pointer"
                >
                  <span>Match Criteria</span>
                </button>
              </div>
            )}
          </div>

          {/* Visit Log */}
          <button
            type="button"
            onClick={() => {
              if (!selectedPerson) {
                showToast('Please select a client first.');
                return;
              }
              setShowVisitLog(true);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold hover:bg-slate-50 cursor-pointer"
          >
            Visit Log
          </button>

          {/* Unassigned Shifts */}
          <button
            type="button"
            onClick={() => {
              if (selectedPerson?.id) {
                try { sessionStorage.setItem('careorbit_selected_client_id', String(selectedPerson.id)); } catch {}
              }
              onNavigate && onNavigate('unassigned-shifts');
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold hover:bg-slate-50 cursor-pointer"
          >
            Unassigned Shifts
          </button>

          {/* Schedule Summary */}
          <button
            type="button"
            onClick={() => {
              if (selectedPerson?.id) {
                try { sessionStorage.setItem('careorbit_selected_client_id', String(selectedPerson.id)); } catch {}
              }
              onNavigate && onNavigate('organization-schedule');
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold hover:bg-slate-50 cursor-pointer"
          >
            Schedule Summary
          </button>
        </div>
      </div>

      {showTaskManager && selectedPerson && (
        <HomeCareTaskManagerModal
          client={selectedPerson}
          onClose={() => setShowTaskManager(false)}
          onTasksChanged={() => showToast('Tasks updated.')}
        />
      )}

      {showListCarePeriods && selectedPerson && (
        <HomeCareListCarePeriodsModal
          client={selectedPerson}
          onClose={() => setShowListCarePeriods(false)}
          onNewCarePeriod={() => {
            setShowListCarePeriods(false);
            if (selectedPerson?.id) {
              try { sessionStorage.setItem('careorbit_selected_client_id', String(selectedPerson.id)); } catch {}
            }
            onNavigate && onNavigate('create-care-period');
          }}
        />
      )}

      {showVisitLog && selectedPerson && (
        <HomeCareVisitLogModal
          client={selectedPerson}
          onClose={() => setShowVisitLog(false)}
          onSaved={() => showToast('Visit log updated.')}
        />
      )}

      {showMatchCriteriaModal && selectedPerson && (
        <HomeCareEditClientModal
          client={selectedPerson}
          initialTab="match"
          onClose={() => setShowMatchCriteriaModal(false)}
          onSaved={() => {
            setShowMatchCriteriaModal(false);
            showToast('Match criteria updated.');
          }}
        />
      )}

      {showStaffPreferences && selectedPerson && (
        <HomeCareStaffPreferencesModal
          client={selectedPerson}
          onClose={() => setShowStaffPreferences(false)}
          onSaved={() => showToast('Staff preferences saved.')}
        />
      )}

      {/* Coming Soon Modal */}
      {comingSoonTitle && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-pearl-200 bg-white p-6 text-center shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-850 space-y-3">
            <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-amber-700">
              Coming Soon
            </span>
            <h3 className="text-base font-black text-slate-950 dark:text-white">{comingSoonTitle}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              This page is coming soon. Share the field specifications to enable it.
            </p>
            <button
              type="button"
              onClick={() => setComingSoonTitle(null)}
              className="mt-2 h-9 rounded-xl bg-rose-700 px-5 text-xs font-bold text-white hover:bg-rose-800 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* 2. LEFT SIDEBAR – SELECTOR */}
        <aside className="lg:col-span-4 xl:col-span-3 rounded-2xl border border-pearl-200/90 bg-white p-4 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-3">
          {/* a. View toggle */}
          <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs">
            {(['Client', 'Employee'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setSelectorMode(m);
                  setSelectedId('');
                }}
                className={`py-1.5 rounded-lg font-semibold transition-colors ${
                  selectorMode === m
                    ? 'bg-white dark:bg-slate-700 text-rose-600 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {/* b. Filters */}
          {selectorMode === 'Client' && (
            <div className="grid grid-cols-2 gap-2">
              <select value={branch} onChange={(e) => setBranch(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="All Branches">All Branches</option>
                {branches.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Pending">Pending</option>
              </select>
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="All">All Types</option>
                <option value="Non-Medical">Non-Medical</option>
                <option value="Medical">Medical</option>
              </select>
              <select value={payerFilter} onChange={(e) => setPayerFilter(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="All">All Payers</option>
                <option value="Private (Self) Pay">Private (Self) Pay</option>
              </select>
            </div>
          )}

          <input
            type="text"
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            placeholder="Filter by tag..."
            className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={findText}
              onChange={(e) => setFindText(e.target.value)}
              placeholder={`Find ${selectorMode.toLowerCase()}...`}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          {/* c. Person list */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-2">
            <div className="grid grid-cols-2 text-[11px] font-bold text-slate-500 px-2 pb-1.5">
              <button type="button" onClick={() => { setSortBy('lastName'); setSortAsc((p) => !p); }} className="text-left flex items-center gap-1 hover:text-rose-600">
                Last Name <ArrowUpDown className="w-3 h-3" />
              </button>
              <button type="button" onClick={() => { setSortBy('firstName'); setSortAsc((p) => !p); }} className="text-left flex items-center gap-1 hover:text-rose-600">
                First Name <ArrowUpDown className="w-3 h-3" />
              </button>
            </div>
            <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {personList.map((p: any) => {
                const active = selectedPerson && String(selectedPerson.id) === String(p.id);
                const last = p.lastName || String(p.name || '').split(' ').slice(-1)[0] || '—';
                const first = p.firstName || String(p.name || '').split(' ')[0] || '—';
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedId(String(p.id))}
                    className={`w-full grid grid-cols-2 text-left px-2 py-2 text-xs transition-colors ${
                      active
                        ? 'bg-rose-50 dark:bg-rose-950/30 border-l-4 border-l-rose-600 font-bold text-rose-700'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <span className="truncate">{last}</span>
                    <span className="truncate">{first}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* RIGHT PANEL */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          {/* 4. SELECTED CLIENT HEADER */}
          {selectedPerson && (
            <div className="rounded-2xl border border-pearl-200/90 bg-white p-4 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-slate-950 dark:text-white">
                    {selectedPerson.name || `${selectedPerson.lastName}, ${selectedPerson.firstName}`}
                  </span>
                  {selectedPerson.mrn && (
                    <button type="button" onClick={() => onNavigate && onNavigate('client-center')} className="text-rose-600 hover:underline font-mono font-semibold">
                      MRN: {selectedPerson.mrn}
                    </button>
                  )}
                  {selectedPerson.gender && <span className="text-slate-400">• {selectedPerson.gender}</span>}
                </div>
                <div className="text-slate-500 mt-1 flex flex-wrap gap-3">
                  <span>{selectedPerson.phone || 'No phone'}</span>
                  {selectedPerson.dob && <span>DOB: {selectedPerson.dob}</span>}
                  <span>
                    {typeof selectedPerson.address === 'string'
                      ? selectedPerson.address
                      : selectedPerson.address
                      ? `${selectedPerson.address.street}, ${selectedPerson.address.city}`
                      : ''}
                  </span>
                </div>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 font-semibold">
                Care Period: Current
              </div>
            </div>
          )}

          {/* 5. CALENDAR TOOLBAR */}
          <div className="rounded-2xl border border-pearl-200/90 bg-white p-4 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => shiftMonth(-1)} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-bold text-sm min-w-[130px] text-center">{monthLabel}</span>
              <button type="button" onClick={() => shiftMonth(1)} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50">
                <ChevronRight className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => setCurrentDate(new Date())} className="px-3 py-1.5 rounded-xl border border-slate-200 font-semibold hover:bg-slate-50">
                Today
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!showListTasks && (
                <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                  {(['Month', 'Week', 'Day'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setViewMode(v)}
                      className={`px-2.5 py-1 rounded-lg font-semibold ${viewMode === v ? 'bg-white dark:bg-slate-700 text-rose-600 shadow-xs' : 'text-slate-500'}`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              )}
              <button type="button" onClick={() => window.print()} className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50" title="Print">
                <Printer className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => showToast('Schedule refreshed.')} className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50" title="Refresh">
                <RefreshCw className="w-3.5 h-3.5 text-rose-600" />
              </button>
              <button type="button" onClick={() => openScheduleModal()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-white text-rose-600 font-semibold hover:bg-rose-50">
                <Plus className="w-3.5 h-3.5" /> Schedule Task
              </button>
              <button
                type="button"
                onClick={() => setShowListTasks((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold"
              >
                {showListTasks ? <CalendarIcon className="w-3.5 h-3.5" /> : <List className="w-3.5 h-3.5" />}
                {showListTasks ? 'Calendar View' : 'List Tasks'}
              </button>
            </div>
          </div>

          {/* 6. CALENDAR OR LIST TASKS VIEW */}
          {!showListTasks ? (
            <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
              <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-center text-xs font-bold text-slate-600 py-2.5">
                {DAYS_OF_WEEK.map((d) => <div key={d}>{d}</div>)}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
                {calendarDays.map((cell) => {
                  const dayTasks = filteredVisits.filter(
                    (v: any) => toCalendarDate(v.scheduledDate || v.date || v.scheduledStart) === cell.iso
                  );
                  const isToday = cell.iso === todayIso;
                  return (
                    <div
                      key={cell.iso}
                      className={`min-h-[96px] p-1.5 text-xs ${
                        !cell.inMonth ? 'bg-slate-50/70 dark:bg-slate-900/40 text-slate-400' : ''
                      }`}
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span
                          className={`w-6 h-6 flex items-center justify-center rounded-full text-[11px] font-bold ${
                            isToday ? 'bg-rose-600 text-white' : ''
                          }`}
                        >
                          {cell.date.getDate()}
                        </span>
                        <button type="button" title={`Schedule task on ${cell.iso}`} aria-label={`Schedule task on ${cell.iso}`} onClick={() => openScheduleModal(cell.iso)} className="flex h-6 w-6 items-center justify-center rounded-full text-slate-400 hover:bg-rose-100 hover:text-rose-600">
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="space-y-1">
                        {dayTasks.map((t: any) => (
                          <button
                            type="button"
                            title="View or edit task details"
                            onClick={() => openScheduleModal(cell.iso, t)}
                            key={t.id}
                            className={`block w-full p-1.5 text-left rounded-lg border text-[10px] leading-tight transition hover:shadow-sm ${
                              STATUS_COLORS[t.status || 'Scheduled'] || STATUS_COLORS.Scheduled
                            }`}
                          >
                            <div className="font-bold truncate">{t.visitType || 'Visit'}</div>
                            <div className="truncate">{t.timeSlot || '09:00 AM'}</div>
                            <div className="truncate opacity-80">{t.employeeName || t.clinicianName || 'Unassigned'}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 7. LEGEND */}
              <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                <div className="flex flex-wrap items-center gap-3">
                  {Object.keys(STATUS_COLORS).map((st) => (
                    <span key={st} className="inline-flex items-center gap-1">
                      <span className={`w-2.5 h-2.5 rounded-full border ${STATUS_COLORS[st]}`} />
                      {st}
                    </span>
                  ))}
                </div>
                <button type="button" onClick={() => setShowListTasks(true)} className="text-rose-600 font-semibold hover:underline">
                  List Tasks
                </button>
              </div>
            </div>
          ) : (
            /* LIST TASKS TABLE */
            <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
              <div className="overflow-x-auto max-h-[540px]">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 font-semibold">
                      <th className="py-3 px-3">Task</th>
                      <th className="py-3 px-2 text-center">A</th>
                      <th className="py-3 px-3">Payment Source</th>
                      <th onClick={() => setTaskSortAsc((p) => !p)} className="py-3 px-3 cursor-pointer select-none hover:text-rose-600">
                        <span className="inline-flex items-center gap-1">Start Time <ArrowUpDown className="w-3 h-3" /></span>
                      </th>
                      <th className="py-3 px-3">End Time</th>
                      <th className="py-3 px-3">Employee</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-center">Print</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredVisits.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-12 text-center text-slate-400 font-medium">
                          No tasks exist for the selected {selectorMode.toLowerCase()} and period.
                        </td>
                      </tr>
                    ) : (
                      filteredVisits.map((v: any) => (
                        <tr key={v.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-3 font-semibold">{v.visitType || 'Home Care Visit'}</td>
                          <td className="py-3 px-2 text-center">
                            {v.authorized === false && <AlertTriangle className="w-3.5 h-3.5 text-amber-500 inline" />}
                          </td>
                          <td className="py-3 px-3">{v.paymentSource || 'Private (Self) Pay'}</td>
                          <td className="py-3 px-3">{toCalendarDate(v.scheduledDate || v.date || v.scheduledStart)} {v.timeIn || v.timeSlot || ''}</td>
                          <td className="py-3 px-3">{toCalendarDate(v.scheduledDate || v.date || v.scheduledStart)} {v.timeOut || ''}</td>
                          <td className="py-3 px-3">{v.employeeName || v.clinicianName || 'Unassigned'}</td>
                          <td className="py-3 px-3">{v.status || 'Not Yet Started'}</td>
                          <td className="py-3 px-3 text-center">
                            <button type="button" onClick={() => window.print()} className="text-slate-500 hover:text-slate-900">
                              <Printer className="w-3.5 h-3.5 inline" />
                            </button>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <button type="button" title="View or edit task details" onClick={() => openScheduleModal(toCalendarDate(v.date || v.scheduledDate), v)} className="text-slate-500 hover:text-rose-600">
                              <Pencil className="w-4 h-4 inline" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      </div>

      <section className="print-only homecare-print-agenda">
        <div className="homecare-print-section-heading">
          <div>
            <p>{selectorMode} schedule · {monthLabel}</p>
            <h2>{selectedPerson?.name || `${selectedPerson?.lastName || ''}, ${selectedPerson?.firstName || ''}`}</h2>
          </div>
          <span>{filteredVisits.length} visit{filteredVisits.length === 1 ? '' : 's'}</span>
        </div>
        <table>
          <thead><tr><th>Date</th><th>Visit / Task</th><th>{selectorMode === 'Client' ? 'Clinician' : 'Client'}</th><th>Time</th><th>Status</th></tr></thead>
          <tbody>
            {filteredVisits.length === 0 ? (
              <tr><td colSpan={5}>No scheduled visits for this {selectorMode.toLowerCase()}.</td></tr>
            ) : [...filteredVisits].sort((a: any, b: any) => toCalendarDate(a.scheduledDate || a.date || a.scheduledStart).localeCompare(toCalendarDate(b.scheduledDate || b.date || b.scheduledStart))).map((visit: any) => (
              <tr key={visit.id}>
                <td>{toCalendarDate(visit.scheduledDate || visit.date || visit.scheduledStart)}</td>
                <td>{visit.visitType || 'Home Care Visit'}</td>
                <td>{selectorMode === 'Client' ? visit.clinicianName || 'Unassigned' : visit.patientName || selectedPerson?.name || 'Client'}</td>
                <td>{visit.timeSlot || visit.timeIn || '—'}</td>
                <td>{visit.status || 'Scheduled'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <ScheduleNewVisitModal
        isOpen={scheduleModalOpen}
        onClose={() => { setScheduleModalOpen(false); setEditingVisit(null); }}
        defaultDate={scheduleModalDate}
        editingVisit={editingVisit}
        defaultPatientId={selectorMode === 'Client' ? String(selectedPerson?.id || '') : undefined}
        defaultPatientName={selectorMode === 'Client' && selectedPerson ? `${selectedPerson.firstName || ''} ${selectedPerson.lastName || ''}`.trim() : ''}
        defaultClinicianId={selectorMode === 'Employee' ? String(selectedPerson?.id || '') : undefined}
        onSuccess={showToast}
      />
    </div>
  );
};
