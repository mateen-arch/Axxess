import React, { useState, useMemo, useEffect } from 'react';
import {
  UserMinus,
  Download,
  RefreshCw,
  Search,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Mail,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

export const HomeCareUnassignedShiftsPage: React.FC = () => {
  const branches = useAgencyBranches();
  const { patients, visits } = useHealthcare();

  const [branch, setBranch] = useState('All Branches');
  const [clientFilter, setClientFilter] = useState('All Clients');
  useEffect(() => {
    try {
      const savedId = sessionStorage.getItem('careorbit_selected_client_id');
      if (savedId) {
        if ((patients || []).some((p: any) => String(p.id) === String(savedId))) {
          setClientFilter(String(savedId));
          sessionStorage.removeItem('careorbit_selected_client_id');
        }
      }
    } catch {}
  }, [patients]);
  const [taskFilter, setTaskFilter] = useState('All');
  const [tagFilter, setTagFilter] = useState('');
  const [searchText, setSearchText] = useState('');
  const [viewMode, setViewMode] = useState<'Month' | 'Week' | 'Day'>('Month');
  const [hideList, setHideList] = useState(false);
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const unassigned = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return (visits || [])
      .filter((v: any) => !removedIds.includes(v.id))
      .filter((v: any) => {
        const isUnassigned =
          !v.clinicianName ||
          String(v.clinicianName).toLowerCase() === 'unassigned' ||
          String(v.status || '').toLowerCase() === 'unassigned';
        if (!isUnassigned) return false;
        if (branch !== 'All Branches' && (v.branch || 'Standard Home Care') !== branch) return false;
        if (clientFilter !== 'All Clients' && String(v.patientId) !== clientFilter) return false;
        if (taskFilter !== 'All' && (v.visitType || 'Visit') !== taskFilter) return false;
        if (tagFilter && !String(v.tags || '').toLowerCase().includes(tagFilter.toLowerCase())) return false;
        if (q) {
          const hay = `${v.visitType || ''} ${v.patientName || ''} ${v.status || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [visits, removedIds, branch, clientFilter, taskFilter, tagFilter, searchText]);

  const allSelected =
    unassigned.length > 0 && unassigned.every((v: any) => selectedIds.includes(v.id));

  const toggleSelectAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(unassigned.map((v: any) => v.id));
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const monthLabel = currentDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const shiftMonth = (delta: number) => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const handleExcelExport = () => {
    const headers = ['Task/Document', 'Scheduled Date', 'Day', 'Scheduled Time', 'Status', 'Client'];
    const rows = unassigned.map((v: any) => {
      const d = String(v.scheduledDate || '').slice(0, 10);
      const dayName = d ? new Date(d).toLocaleDateString('en-US', { weekday: 'short' }) : '—';
      return [
        v.visitType || 'Home Care Visit',
        d,
        dayName,
        v.timeSlot || '09:00 AM',
        v.status || 'Unassigned',
        v.patientName || '—',
      ];
    });
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'unassigned-shifts.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 pb-12">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {toast}
        </div>
      )}

      {/* Header matching Alert Center */}
      <div className="flex flex-col gap-4 rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <UserMinus size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              Unassigned Shifts
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              View, reassign, or broadcast open shifts without an assigned caregiver.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExcelExport}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
        >
          <Download className="w-3.5 h-3.5 text-emerald-600" /> Excel Export
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Branch</label>
            <select value={branch} onChange={(e) => setBranch(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="All Branches">All Branches</option>
              {branches.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Client</label>
            <select value={clientFilter} onChange={(e) => setClientFilter(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="All Clients">All Clients</option>
              {(patients || []).map((p: any) => (
                <option key={p.id} value={p.id}>{p.lastName}, {p.firstName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tasks</label>
            <select value={taskFilter} onChange={(e) => setTaskFilter(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="All">All</option>
              <option value="Home Care Visit">Home Care Visit</option>
              <option value="Skilled Nurse Visit">Skilled Nurse Visit</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tags</label>
            <input type="text" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} placeholder="Filter tags..." className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Filter by Text</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search tasks..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Period Navigation */}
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
          <button type="button" onClick={() => showToast('Unassigned shifts refreshed.')} className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50" title="Refresh">
            <RefreshCw className="w-3.5 h-3.5 text-rose-600" />
          </button>
          <button
            type="button"
            onClick={() => setHideList((p) => !p)}
            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold"
          >
            {hideList ? 'Show List' : 'Hide List'}
          </button>
        </div>
      </div>

      {/* Unassigned Tasks Table */}
      {!hideList && (
        <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                  <th className="py-3 px-4 w-10">
                    <input type="checkbox" checked={allSelected} onChange={toggleSelectAll} className="rounded border-slate-300 text-rose-600" />
                  </th>
                  <th className="py-3 px-4">Task/Document</th>
                  <th className="py-3 px-4">Scheduled Date</th>
                  <th className="py-3 px-4">Day</th>
                  <th className="py-3 px-4">Scheduled Time</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {unassigned.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400 font-medium">
                      No Tasks Found
                    </td>
                  </tr>
                ) : (
                  unassigned.map((v: any) => {
                    const d = String(v.scheduledDate || '').slice(0, 10);
                    const dayName = d ? new Date(d).toLocaleDateString('en-US', { weekday: 'short' }) : '—';
                    return (
                      <tr key={v.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4">
                          <input type="checkbox" checked={selectedIds.includes(v.id)} onChange={() => toggleOne(v.id)} className="rounded border-slate-300 text-rose-600" />
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{v.visitType || 'Home Care Visit'}</td>
                        <td className="py-3 px-4">{d || '—'}</td>
                        <td className="py-3 px-4">{dayName}</td>
                        <td className="py-3 px-4">{v.timeSlot || '09:00 AM'}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700">
                            {v.status || 'Unassigned'}
                          </span>
                        </td>
                        <td className="py-3 px-4">{v.patientName || '—'}</td>
                        <td className="py-3 px-4 text-right">
                          <button type="button" onClick={() => showToast('Reassign modal opened.')} className="text-rose-600 hover:underline font-semibold">
                            Reassign
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. BULK ACTIONS */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={selectedIds.length === 0}
          onClick={() => {
            setRemovedIds((p) => [...p, ...selectedIds]);
            showToast(`Deleted ${selectedIds.length} shift(s).`);
            setSelectedIds([]);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-rose-600 text-xs font-semibold disabled:opacity-40"
        >
          <Trash2 className="w-3.5 h-3.5" /> Delete
        </button>
        <button
          type="button"
          disabled={selectedIds.length === 0}
          onClick={() => showToast(`Reassigning ${selectedIds.length} shift(s).`)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-40"
        >
          <UserPlus className="w-3.5 h-3.5" /> Reassign
        </button>
        <button
          type="button"
          disabled={selectedIds.length === 0}
          onClick={() => showToast(`Email broadcast sent for ${selectedIds.length} shift(s).`)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-40"
        >
          <Mail className="w-3.5 h-3.5" /> Email
        </button>
      </div>
    </div>
  );
};
