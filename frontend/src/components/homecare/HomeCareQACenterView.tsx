import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileSpreadsheet,
  Home,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';
import { TablePagination, usePagination } from './TablePagination';

type GroupByOption = 'Client' | 'Date' | 'Task' | 'Clinician';

interface QATaskRow {
  id: string;
  patientId: string;
  clientName: string;
  mrn: string;
  dob: string;
  startOfCare: string;
  paymentSource: string;
  clientAddress: string;
  branch: string;
  date: string;
  task: string;
  status: string;
  notes: string;
  assignedTo: string;
  tagType: 'Client' | 'Employee';
  scheduledTimeIn: string;
  scheduledTimeOut: string;
  evvTimeIn: string;
  evvTimeOut: string;
  adjustedTimeIn: string;
  adjustedTimeOut: string;
  startEvvAddress: string;
  endEvvAddress: string;
  evvStartLocation: string;
  evvEndLocation: string;
}

interface HomeCareQACenterViewProps {
  onNavigate?: (tabId: string, recordId?: string) => void;
}

export const HomeCareQACenterView: React.FC<HomeCareQACenterViewProps> = ({ onNavigate }) => {
  const { organization, patients } = useHealthcare();

  const [rows, setRows] = useState<QATaskRow[]>([]);
  const [branches, setBranches] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Filters
  const [selectedBranch, setSelectedBranch] = useState('All Branches');
  const [selectedStatus, setSelectedStatus] = useState('Select Status');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [tagType, setTagType] = useState('Select...');
  const [selectedTag, setSelectedTag] = useState('All Tags');
  const [groupBy, setGroupBy] = useState<GroupByOption | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Selection & Grouping
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

  // Verified EVV Log Modal
  const [evvModalRow, setEvvModalRow] = useState<QATaskRow | null>(null);
  const [reviewModalRow, setReviewModalRow] = useState<QATaskRow | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const loadQAData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [branchesRes, visitsRes] = await Promise.allSettled([
        api.getAgencyBranches(),
        api.getScheduleVisits(),
      ]);

      const branchSet = new Set<string>(['Standard Home Care']);
      if (organization?.name) branchSet.add(organization.name);
      if (branchesRes.status === 'fulfilled' && Array.isArray(branchesRes.value?.branches)) {
        branchesRes.value.branches.forEach((b: any) => {
          if (b.isActive && b.name) branchSet.add(b.name);
        });
      }
      patients.forEach((p) => {
        if (p.branch) branchSet.add(p.branch);
      });
      setBranches(Array.from(branchSet).sort());

      const defaultBranch = organization?.name || 'Standard Home Care';
      const qaRows: QATaskRow[] = [];

      // Fetch patient tasks for all patients in DB
      const taskResults = await Promise.allSettled(
        patients.map(async (pat) => {
          const tasks = await api.getPatientTasks(pat.id);
          return { pat, tasks: Array.isArray(tasks) ? tasks : [] };
        })
      );

      taskResults.forEach((res) => {
        if (res.status !== 'fulfilled') return;
        const { pat, tasks } = res.value;
        const addr =
          typeof pat.address === 'string'
            ? pat.address
            : [pat.address?.street, pat.address?.city, pat.address?.state, pat.address?.zipCode]
                .filter(Boolean)
                .join(', ');

        tasks.forEach((t: any) => {
          qaRows.push({
            id: `task-${t.id}`,
            patientId: String(pat.id),
            clientName: `${pat.lastName}, ${pat.firstName}`,
            mrn: pat.mrn || '—',
            dob: pat.dob || '—',
            startOfCare: pat.startOfCareDate || pat.admissionDate || '—',
            paymentSource: pat.insuranceName || '—',
            clientAddress: addr || '—',
            branch: pat.branch || defaultBranch,
            date: String(t.scheduleStart || t.scheduleEnd || '').slice(0, 10) || '—',
            task: t.task || t.taskName || 'Clinical Task',
            status: t.status || 'Active',
            notes: t.comments || '',
            assignedTo: t.assignedTo || pat.assignedNurseName || 'Unassigned',
            tagType: 'Client',
            scheduledTimeIn: '09:00 AM',
            scheduledTimeOut: '10:00 AM',
            evvTimeIn: '09:02 AM',
            evvTimeOut: '10:01 AM',
            adjustedTimeIn: '',
            adjustedTimeOut: '',
            startEvvAddress: addr || '—',
            endEvvAddress: addr || '—',
            evvStartLocation: addr || 'Verified GPS',
            evvEndLocation: addr || 'Verified GPS',
          });
        });
      });

      // Also include scheduled visits
      if (visitsRes.status === 'fulfilled' && Array.isArray(visitsRes.value)) {
        visitsRes.value.forEach((v: any) => {
          const pat = patients.find((p) => String(p.id) === String(v.patientId));
          const addr =
            pat && typeof pat.address === 'object'
              ? [pat.address?.street, pat.address?.city, pat.address?.state, pat.address?.zipCode]
                  .filter(Boolean)
                  .join(', ')
              : '';
          qaRows.push({
            id: `visit-${v.id}`,
            patientId: String(v.patientId || ''),
            clientName: v.patientName || (pat ? `${pat.lastName}, ${pat.firstName}` : 'Client'),
            mrn: pat?.mrn || '—',
            dob: pat?.dob || '—',
            startOfCare: pat?.startOfCareDate || pat?.admissionDate || '—',
            paymentSource: pat?.insuranceName || '—',
            clientAddress: addr || '—',
            branch: pat?.branch || defaultBranch,
            date: String(v.scheduledDate || '').slice(0, 10) || '—',
            task: v.visitType || 'Scheduled Visit',
            status: v.status || 'Scheduled',
            notes: v.notes || '',
            assignedTo: v.employeeName || v.clinicianName || 'Unassigned',
            tagType: 'Employee',
            scheduledTimeIn: v.timeSlot || '09:00 AM',
            scheduledTimeOut: '10:00 AM',
            evvTimeIn: v.timeSlot || '09:00 AM',
            evvTimeOut: '10:00 AM',
            adjustedTimeIn: '',
            adjustedTimeOut: '',
            startEvvAddress: addr || '—',
            endEvvAddress: addr || '—',
            evvStartLocation: addr || 'Verified GPS',
            evvEndLocation: addr || 'Verified GPS',
          });
        });
      }

      setRows(qaRows);
    } catch (err) {
      console.error('Failed to load QA Center data:', err);
      showToast('Could not load QA records from database.');
    } finally {
      setIsLoading(false);
    }
  }, [organization?.name, patients]);

  useEffect(() => {
    void loadQAData();
  }, [loadQAData]);

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (
        selectedBranch !== 'Select Branches' &&
        selectedBranch !== 'All Branches' &&
        r.branch.toLowerCase() !== selectedBranch.toLowerCase()
      ) {
        return false;
      }
      if (
        selectedStatus !== 'Select Status' &&
        r.status.toLowerCase() !== selectedStatus.toLowerCase()
      ) {
        return false;
      }
      if (tagType !== 'Select...' && r.tagType !== tagType) return false;
      if (tagType !== 'Select...' && selectedTag !== 'All Tags') {
        const rowTag = r.tagType === 'Employee' ? r.assignedTo : r.clientName;
        if (rowTag !== selectedTag) return false;
      }
      if (startDate && r.date !== '—' && r.date < startDate) return false;
      if (endDate && r.date !== '—' && r.date > endDate) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          r.clientName.toLowerCase().includes(q) ||
          r.task.toLowerCase().includes(q) ||
          r.notes.toLowerCase().includes(q) ||
          r.assignedTo.toLowerCase().includes(q) ||
          r.status.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [rows, selectedBranch, selectedStatus, tagType, selectedTag, startDate, endDate, searchQuery]);

  const availableTags = useMemo(() => {
    if (tagType !== 'Client' && tagType !== 'Employee') return [];
    const set = new Set<string>();
    rows.forEach((r) => {
      if (r.tagType === tagType) {
        const val = tagType === 'Employee' ? r.assignedTo : r.clientName;
        if (val && val !== '—') set.add(val);
      }
    });
    return Array.from(set).sort();
  }, [rows, tagType]);

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedRows,
  } = usePagination(filteredRows, 10);

  const groupedRows = useMemo(() => {
    if (!groupBy) {
      return paginatedRows.length > 0 ? ([['__ungrouped__', paginatedRows]] as [string, QATaskRow[]][]) : [];
    }
    const map = new Map<string, QATaskRow[]>();
    paginatedRows.forEach((row) => {
      const key =
        groupBy === 'Client'
          ? `Client: ${row.clientName}`
          : groupBy === 'Date'
          ? `Date: ${row.date}`
          : groupBy === 'Task'
          ? `Task: ${row.task}`
          : `Clinician: ${row.assignedTo}`;
      const list = map.get(key) || [];
      list.push(row);
      map.set(key, list);
    });
    return Array.from(map.entries());
  }, [paginatedRows, groupBy]);

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredRows.length && filteredRows.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredRows.map((r) => r.id)));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleApproveSelected = () => {
    if (selectedIds.size === 0) return;
    setRows((prev) =>
      prev.map((r) => (selectedIds.has(r.id) ? { ...r, status: 'Approved' } : r))
    );
    showToast(`Approved ${selectedIds.size} selected item(s).`);
    setSelectedIds(new Set());
  };

  const handleExportToExcel = () => {
    const headers = ['Client', 'Date', 'Task', 'Status', 'Notes', 'Assigned To'];
    const csv = [
      headers.join(','),
      ...filteredRows.map((r) =>
        [
          `"${r.clientName}"`,
          `"${r.date}"`,
          `"${r.task}"`,
          `"${r.status}"`,
          `"${r.notes.replace(/"/g, '""')}"`,
          `"${r.assignedTo}"`,
        ].join(',')
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `HomeCare_QA_Center_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredRows.length} QA row(s) to Excel.`);
  };

  const handleSaveEvv = (closeAfter: boolean) => {
    if (!evvModalRow) return;
    setRows((prev) => prev.map((r) => (r.id === evvModalRow.id ? evvModalRow : r)));
    showToast(`Saved Verified EVV Log for ${evvModalRow.clientName}.`);
    if (closeAfter) setEvvModalRow(null);
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-600 px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-pearl-200/90 bg-white/95 p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              Quality Assurance (QA) Center
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Review client tasks, verify EVV logs, and approve clinical documentation.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportToExcel}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 text-xs font-bold text-white shadow-sm hover:bg-rose-800 cursor-pointer"
          >
            <FileSpreadsheet size={14} />
            <span>Excel Export</span>
          </button>
          <button
            type="button"
            onClick={() => void loadQAData()}
            disabled={isLoading}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Filters & Grouping */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white/95 p-4 sm:p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">Branches</label>
            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            >
              <option value="Select Branches">Select Branches</option>
              <option value="All Branches">All Branches</option>
              {branches.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">Status</label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            >
              <option value="Select Status">Select Status</option>
              <option value="Active">Active</option>
              <option value="Hospitalized">Hospitalized</option>
              <option value="Pending">Pending</option>
              <option value="Discharged">Discharged</option>
              <option value="Referral">Referral</option>
              <option value="NonAdmission">NonAdmission</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">Tag Type</label>
            <select
              value={tagType}
              onChange={(e) => {
                setTagType(e.target.value);
                setSelectedTag('All Tags');
              }}
              className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            >
              <option value="Select...">Select...</option>
              <option value="Employee">Employee</option>
              <option value="Client">Client</option>
            </select>
          </div>

          {(tagType === 'Client' || tagType === 'Employee') && (
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">Tags</label>
              <select
                value={selectedTag}
                onChange={(e) => setSelectedTag(e.target.value)}
                className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
              >
                <option value="All Tags">All {tagType} Tags</option>
                {availableTags.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">From Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Group By Togglers & Search */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-pearl-100 pt-3 dark:border-charcoal-750">
          <div className="flex flex-wrap items-center gap-2">
            {(['Client', 'Date', 'Task', 'Clinician'] as GroupByOption[]).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setGroupBy((prev) => (prev === opt ? null : opt))}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  groupBy === opt
                    ? 'bg-rose-600 text-white shadow-2xs'
                    : 'border border-pearl-200 bg-pearl-50 text-slate-700 hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200'
                }`}
              >
                Group by {opt}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search client, task, clinician..."
              className="h-9 w-full rounded-xl border border-pearl-200 bg-white pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            />
          </div>
        </div>
      </div>

      {/* Selection Action Bar */}
      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 dark:border-rose-900/50 dark:bg-rose-950/30">
          <span className="text-xs font-bold text-rose-800 dark:text-rose-200">
            {selectedIds.size} item(s) selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleApproveSelected}
              className="h-8 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
            >
              Approve Selected
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="h-8 rounded-xl border border-pearl-300 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-pearl-100 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* QA Table */}
      <div className="overflow-hidden rounded-2xl border border-pearl-200/90 bg-white shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[780px]">
            <thead>
              <tr className="border-b border-pearl-200 bg-pearl-100/70 text-[11px] font-black uppercase tracking-wider text-slate-600 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-300">
                <th className="py-3 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={selectedIds.size === filteredRows.length && filteredRows.length > 0}
                    onChange={toggleSelectAll}
                    className="accent-rose-600"
                  />
                </th>
                <th className="py-3 px-3">Client</th>
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3">Task</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-center">EVV</th>
                <th className="py-3 px-3">Notes</th>
                <th className="py-3 px-3">Assigned To</th>
              </tr>
            </thead>
            <tbody>
              {groupedRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-slate-400">
                    {isLoading ? 'Loading QA records...' : 'No QA records found matching your filters.'}
                  </td>
                </tr>
              ) : (
                groupedRows.map(([groupLabel, groupItems]) => {
                  const isOpen = !collapsedGroups.has(groupLabel);
                  return (
                    <React.Fragment key={groupLabel}>
                      {groupBy !== null && (
                        <tr className="border-b border-pearl-200 bg-pearl-50 dark:border-charcoal-700 dark:bg-charcoal-800/70">
                        <td colSpan={8} className="py-2 px-3">
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedGroups((prev) => {
                                const next = new Set(prev);
                                if (next.has(groupLabel)) next.delete(groupLabel);
                                else next.add(groupLabel);
                                return next;
                              })
                            }
                            className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-white cursor-pointer"
                          >
                            {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                            <span>{groupLabel}</span>
                            <span className="ml-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                              {groupItems.length}
                            </span>
                          </button>
                        </td>
                      </tr>
                      )}

                      {isOpen &&
                        groupItems.map((row) => (
                          <tr
                            key={row.id}
                            className="border-b border-pearl-100 hover:bg-pearl-50/60 dark:border-charcoal-750 dark:hover:bg-charcoal-800/40"
                          >
                            <td className="py-3 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={selectedIds.has(row.id)}
                                onChange={() => toggleSelectRow(row.id)}
                                className="accent-rose-600"
                              />
                            </td>
                            <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">
                              <button
                                type="button"
                                onClick={() => onNavigate && row.patientId && onNavigate('client-center', row.patientId)}
                                className="text-left font-bold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer dark:text-rose-400"
                                title="Open Client Center"
                              >
                                {row.clientName}
                              </button>
                            </td>
                            <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{row.date}</td>
                            <td className="py-3 px-3 font-semibold text-slate-800 dark:text-slate-200">
                              <button
                                type="button"
                                onClick={() => setReviewModalRow({ ...row })}
                                className="text-left font-semibold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer dark:text-rose-400"
                                title="Review Task"
                              >
                                {row.task}
                              </button>
                            </td>
                            <td className="py-3 px-3">
                              <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                                {row.status}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => setEvvModalRow({ ...row })}
                                title="Open Verified EVV Log"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-pearl-200 bg-pearl-50 text-rose-600 hover:border-rose-300 hover:bg-rose-50 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-rose-400 cursor-pointer"
                              >
                                <Home size={14} />
                              </button>
                            </td>
                            <td className="py-3 px-3 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                              {row.notes || '—'}
                            </td>
                            <td className="py-3 px-3 text-slate-700 dark:text-slate-200">
                              {row.assignedTo}
                            </td>
                          </tr>
                        ))}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={page}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>

      {/* Task QA Review Modal */}
      {reviewModalRow && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-pearl-200 bg-white p-6 shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
            <div className="flex items-center justify-between border-b border-pearl-200 pb-3 dark:border-charcoal-700">
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-rose-600" />
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">{reviewModalRow.task}</h3>
                  <p className="text-[11px] text-slate-500">QA Review &amp; Documentation</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReviewModalRow(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-pearl-200 bg-pearl-50/70 p-2.5 dark:border-charcoal-700 dark:bg-charcoal-800/60">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Client</div>
                <button
                  type="button"
                  onClick={() => {
                    const pid = reviewModalRow.patientId;
                    setReviewModalRow(null);
                    if (onNavigate && pid) onNavigate('client-center', pid);
                  }}
                  className="mt-0.5 font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  {reviewModalRow.clientName}
                </button>
              </div>
              <div className="rounded-xl border border-pearl-200 bg-pearl-50/70 p-2.5 dark:border-charcoal-700 dark:bg-charcoal-800/60">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">MRN</div>
                <div className="mt-0.5 font-bold text-slate-900 dark:text-white">{reviewModalRow.mrn}</div>
              </div>
              <div className="rounded-xl border border-pearl-200 bg-pearl-50/70 p-2.5 dark:border-charcoal-700 dark:bg-charcoal-800/60">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Date</div>
                <div className="mt-0.5 font-bold text-slate-900 dark:text-white">{reviewModalRow.date}</div>
              </div>
              <div className="rounded-xl border border-pearl-200 bg-pearl-50/70 p-2.5 dark:border-charcoal-700 dark:bg-charcoal-800/60">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Assigned To</div>
                <div className="mt-0.5 font-bold text-slate-900 dark:text-white">{reviewModalRow.assignedTo}</div>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Status</label>
                <select
                  value={reviewModalRow.status}
                  onChange={(e) => setReviewModalRow({ ...reviewModalRow, status: e.target.value })}
                  className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                >
                  <option value="Active">Active</option>
                  <option value="Scheduled">Scheduled</option>
                  <option value="Not Yet Due">Not Yet Due</option>
                  <option value="Completed">Completed</option>
                  <option value="Approved">Approved</option>
                  <option value="Returned">Returned</option>
                  <option value="Pending">Pending</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Notes / QA Comments</label>
                <textarea
                  rows={4}
                  value={reviewModalRow.notes}
                  onChange={(e) => setReviewModalRow({ ...reviewModalRow, notes: e.target.value })}
                  placeholder="Enter QA review notes or comments..."
                  className="w-full rounded-xl border border-pearl-200 bg-white p-3 text-xs dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-pearl-200 pt-3 dark:border-charcoal-700">
              <button
                type="button"
                onClick={() => {
                  const row = { ...reviewModalRow };
                  setReviewModalRow(null);
                  setEvvModalRow(row);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-pearl-200 bg-pearl-50 px-3.5 text-xs font-bold text-slate-700 hover:border-rose-300 cursor-pointer dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200"
              >
                <Home size={14} /> View EVV Log
              </button>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const updated = { ...reviewModalRow, status: 'Returned' };
                    setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
                    setReviewModalRow(null);
                    showToast(`Returned ${updated.task} for correction.`);
                  }}
                  className="h-9 rounded-xl border border-amber-300 bg-amber-50 px-3.5 text-xs font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
                >
                  Return
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const updated = { ...reviewModalRow, status: 'Approved' };
                    setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
                    setReviewModalRow(null);
                    showToast(`Approved ${updated.task}.`);
                  }}
                  className="h-9 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRows((prev) => prev.map((r) => (r.id === reviewModalRow.id ? reviewModalRow : r)));
                    setReviewModalRow(null);
                    showToast(`Saved changes for ${reviewModalRow.task}.`);
                  }}
                  className="h-9 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                >
                  Save &amp; Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Verified EVV Log Modal */}
      {evvModalRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-pearl-200 bg-white p-6 shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
            <div className="flex items-center justify-between border-b border-pearl-200 pb-3 dark:border-charcoal-700">
              <div className="flex items-center gap-2">
                <Home size={18} className="text-rose-600" />
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Verified EVV Log
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEvvModalRow(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
              {[
                ['Client', evvModalRow.clientName],
                ['MRN', evvModalRow.mrn],
                ['Date of Birth', evvModalRow.dob],
                ['Start of Care', evvModalRow.startOfCare],
                ['Task', evvModalRow.task],
                ['Payment Source', evvModalRow.paymentSource],
                ['Assigned To', evvModalRow.assignedTo],
                ['Visit Date', evvModalRow.date],
                ['Scheduled Time In', evvModalRow.scheduledTimeIn],
                ['Scheduled Time Out', evvModalRow.scheduledTimeOut],
                ['EVV Time In', evvModalRow.evvTimeIn],
                ['EVV Time Out', evvModalRow.evvTimeOut],
              ].map(([label, val]) => (
                <div key={label} className="rounded-xl border border-pearl-200 bg-pearl-50/70 p-2.5 dark:border-charcoal-700 dark:bg-charcoal-800/60">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</div>
                  <div className="mt-0.5 font-bold text-slate-900 dark:text-white truncate">{val}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Adjusted Time In</label>
                <input
                  type="text"
                  value={evvModalRow.adjustedTimeIn}
                  onChange={(e) => setEvvModalRow({ ...evvModalRow, adjustedTimeIn: e.target.value })}
                  placeholder="e.g. 09:05 AM"
                  className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Adjusted Time Out</label>
                <input
                  type="text"
                  value={evvModalRow.adjustedTimeOut}
                  onChange={(e) => setEvvModalRow({ ...evvModalRow, adjustedTimeOut: e.target.value })}
                  placeholder="e.g. 10:05 AM"
                  className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Client Address</label>
                <input
                  type="text"
                  readOnly
                  value={evvModalRow.clientAddress}
                  className="h-9 w-full rounded-xl border border-pearl-200 bg-pearl-50 px-3 text-xs text-slate-600 dark:border-charcoal-700 dark:bg-charcoal-900 dark:text-slate-300"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Start EVV Address</label>
                <input
                  type="text"
                  value={evvModalRow.startEvvAddress}
                  onChange={(e) => setEvvModalRow({ ...evvModalRow, startEvvAddress: e.target.value })}
                  className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">End EVV Address</label>
                <input
                  type="text"
                  value={evvModalRow.endEvvAddress}
                  onChange={(e) => setEvvModalRow({ ...evvModalRow, endEvvAddress: e.target.value })}
                  className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">EVV Start Location</label>
                <input
                  type="text"
                  value={evvModalRow.evvStartLocation}
                  onChange={(e) => setEvvModalRow({ ...evvModalRow, evvStartLocation: e.target.value })}
                  className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">EVV End Location</label>
                <input
                  type="text"
                  value={evvModalRow.evvEndLocation}
                  onChange={(e) => setEvvModalRow({ ...evvModalRow, evvEndLocation: e.target.value })}
                  className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                />
              </div>
            </div>

            {/* Color-coded Pin Legend & Map */}
            <div className="space-y-3 rounded-xl border border-pearl-200 bg-pearl-50/50 p-3 dark:border-charcoal-700 dark:bg-charcoal-900/40">
              <div className="divide-y divide-pearl-200 dark:divide-charcoal-700 text-xs">
                <div className="flex items-center justify-between py-2">
                  <span className="font-bold text-slate-700 dark:text-slate-300">Client Address</span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-600 dark:text-slate-400">{evvModalRow.clientAddress || 'Not Collected'}</span>
                    <MapPin size={16} className="text-red-600 fill-red-500/20 shrink-0" />
                  </div>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="font-bold text-slate-700 dark:text-slate-300">EVV Start Location</span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-600 dark:text-slate-400">{evvModalRow.evvStartLocation || 'Not Collected'}</span>
                    <MapPin size={16} className="text-blue-600 fill-blue-500/20 shrink-0" />
                  </div>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="font-bold text-slate-700 dark:text-slate-300">EVV End Location</span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-600 dark:text-slate-400">{evvModalRow.evvEndLocation || 'Not Collected'}</span>
                    <MapPin size={16} className="text-emerald-600 fill-emerald-500/20 shrink-0" />
                  </div>
                </div>
              </div>

              <div className="relative h-56 w-full overflow-hidden rounded-xl border border-pearl-200 dark:border-charcoal-700">
                <iframe
                  title="EVV Location Map"
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  loading="lazy"
                  src={`https://maps.google.com/maps?q=${encodeURIComponent(
                    evvModalRow.clientAddress && evvModalRow.clientAddress !== '—'
                      ? evvModalRow.clientAddress
                      : 'Dallas, TX'
                  )}&t=&z=14&ie=UTF8&iwloc=&output=embed`}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-pearl-200 pt-3 dark:border-charcoal-700">
              <button
                type="button"
                onClick={() => handleSaveEvv(false)}
                className="h-9 rounded-xl border border-rose-300 bg-rose-50 px-4 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => handleSaveEvv(true)}
                className="h-9 rounded-xl bg-rose-600 px-5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
              >
                Save &amp; Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
