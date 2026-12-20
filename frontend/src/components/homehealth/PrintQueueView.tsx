import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Search,
  Printer,
  RefreshCw,
  FileSpreadsheet,
  CheckCircle2,
  Calendar,
  X,
  ChevronDown,
  ChevronRight,
  Check,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';
import { api } from '../../services/api';
import { openClinicalPrintWindow, ClinicalPrintRecord } from './printClinicalNoteTemplate';

interface PrintQueueViewProps {
  onBack: () => void;
  onSelectPatient?: (patientName: string) => void;
}

type GroupByOption = 'Patient' | 'Date' | 'Task' | 'Clinician';

interface PrintQueueItem {
  id: string;
  sourceType: 'order' | 'task';
  patientName: string;
  eventDate: string;
  task: string;
  status: string;
  userName: string;
  branch: string;
  rawPatient?: any;
  rawRecord?: any;
}

export const PrintQueueView: React.FC<PrintQueueViewProps> = ({
  onBack,
  onSelectPatient,
}) => {
  const { organization, orders, patients, refreshDashboardData } = useHealthcare();
  const agencyBranches = useAgencyBranches();
  const [patientTasks, setPatientTasks] = useState<PrintQueueItem[]>([]);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);

  const homeHealthPatients = useMemo(
    () => (patients || []).filter((pat: any) => String(pat.serviceLine || 'home_health').toLowerCase() === 'home_health'),
    [patients]
  );

  const loadPatientTasks = useCallback(async () => {
    if (homeHealthPatients.length === 0) {
      setPatientTasks([]);
      return;
    }
    try {
      setIsLoadingTasks(true);
      const placeholderAssignees = new Set(['admission coordinator', 'clinical supervisor', 'attending physician']);
      const results = await Promise.allSettled(
        homeHealthPatients.map(async (pat) => {
          const tasks = await api.getPatientTasks(pat.id);
          return (Array.isArray(tasks) ? tasks : [])
            .filter((t: any) => !placeholderAssignees.has(String(t.assignedTo || '').trim().toLowerCase()))
            .map((t: any) => ({
            id: `task-${pat.id}-${t.id}`,
            sourceType: 'task' as const,
            patientName: `${pat.lastName}, ${pat.firstName}`,
            eventDate: (() => {
              const raw = String(t.scheduleStart || t.scheduleEnd || '').slice(0, 10);
              const usDate = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
              return usDate ? `${usDate[3]}-${usDate[1]}-${usDate[2]}` : raw || '—';
            })(),
            task: t.task || t.taskName || 'Clinical Task',
            status: t.status || 'Scheduled',
            userName: t.assignedTo || pat.assignedNurseName || 'Unassigned',
            branch: pat.branch || organization?.name || 'Main Branch',
            rawPatient: pat,
            rawRecord: t,
          }));
        })
      );
      const combined: PrintQueueItem[] = [];
      results.forEach((r) => {
        if (r.status === 'fulfilled') combined.push(...r.value);
      });
      setPatientTasks(combined);
    } catch (err) {
      console.error('Failed to load patient tasks for print queue:', err);
    } finally {
      setIsLoadingTasks(false);
    }
  }, [homeHealthPatients, organization?.name]);

  useEffect(() => {
    void loadPatientTasks();
  }, [loadPatientTasks]);

  const itemsList = useMemo<PrintQueueItem[]>(() => {
    const hhPatientIds = new Set(homeHealthPatients.flatMap((p) => [String(p.id), String(p.mrn)]));
    const orderItems: PrintQueueItem[] = orders
      .filter(
        (order) =>
          order.status === 'Created' &&
          order.printStatus !== 'Printed' &&
          (!order.patientId || hhPatientIds.has(String(order.patientId)))
      )
      .map((order) => {
        const matchedPat = homeHealthPatients.find(
          (patient) => patient.id === order.patientId || patient.mrn === order.patientId
        );
        return {
          id: order.id,
          sourceType: 'order' as const,
          patientName: order.patientName,
          eventDate: String(order.date || '').slice(0, 10) || '—',
          task: order.summaryTitle || order.orderType,
          status: order.status,
          userName: order.clinicianSignature || 'Unassigned',
          branch: matchedPat?.branch || organization?.name || 'Main Branch',
          rawPatient: matchedPat,
          rawRecord: order,
        };
      });
    return [...orderItems, ...patientTasks];
  }, [orders, homeHealthPatients, patientTasks, organization?.name]);

  const branches = agencyBranches;

  const [selectedBranch, setSelectedBranch] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [groupBy, setGroupBy] = useState<GroupByOption>('Patient');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.size === filteredItems.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredItems.map((i) => i.id)));
    }
  };

  const handleToggleSelectItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filteredItems = useMemo(() => {
    return itemsList.filter((item) => {
      if (selectedBranch !== 'All' && item.branch !== selectedBranch) return false;
      const itemDate = item.eventDate !== '—' ? item.eventDate : '';
      if (startDate && itemDate && itemDate < startDate) return false;
      if (endDate && itemDate && itemDate > endDate) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.patientName.toLowerCase().includes(q) ||
          item.task.toLowerCase().includes(q) ||
          item.userName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [itemsList, selectedBranch, startDate, endDate, searchQuery]);

  const groupedItems = useMemo(() => {
    const groups = new Map<string, PrintQueueItem[]>();
    filteredItems.forEach((item) => {
      const key =
        groupBy === 'Patient'
          ? `Patient: ${item.patientName}`
          : groupBy === 'Date'
          ? `Event Date: ${item.eventDate}`
          : groupBy === 'Task'
          ? `Task: ${item.task}`
          : `Clinician: ${item.userName}`;
      const existing = groups.get(key) || [];
      existing.push(item);
      groups.set(key, existing);
    });
    return Array.from(groups.entries());
  }, [filteredItems, groupBy]);

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleMarkAsPrinted = async () => {
    if (selectedIds.size === 0) {
      showToast('Please select at least one item to mark as printed.');
      return;
    }
    const ids = filteredItems.filter((item) => selectedIds.has(item.id) && item.sourceType === 'order').map((item) => item.id);
    if (ids.length === 0) {
      showToast('Select at least one order to mark as printed. Patient tasks can be printed from their row.');
      return;
    }
    try { const result = await api.markOrdersPrinted(ids); setSelectedIds(new Set()); await refreshDashboardData(); showToast(`Marked ${result.updated} order(s) as printed.`); }
    catch (error) { showToast(error instanceof Error ? error.message : 'Could not update the print queue.'); }
  };

  const toClinicalRecord = (item: PrintQueueItem): ClinicalPrintRecord => {
    const p: any = item.rawPatient || {};
    const r: any = item.rawRecord || {};
    const extra: any = r.clinicalData || r.details || r.assessment || {};
    const diagList: any[] = Array.isArray(p.diagnoses) ? p.diagnoses : [];
    const primaryDx =
      r.primaryDx ||
      p.primaryDiagnosis ||
      (diagList[0] ? `${diagList[0].code ? diagList[0].code + ' - ' : ''}${diagList[0].description || diagList[0].diagnosis || ''}` : '');
    const secondaryDx =
      r.secondaryDx ||
      p.secondaryDiagnosis ||
      (diagList[1] ? `${diagList[1].code ? diagList[1].code + ' - ' : ''}${diagList[1].description || diagList[1].diagnosis || ''}` : '');
    const vitals = extra.vitals || r.vitals || p.latestVitals || {};

    return {
      organizationName: organization?.name || item.branch || 'CareOrbit Agency',
      taskTitle: item.task || 'Clinical Visit Note',
      patientName: item.patientName,
      dob: String(p.dob || p.dateOfBirth || '').slice(0, 10),
      mrn: String(p.mrn || ''),
      visitDate: item.eventDate !== '—' ? item.eventDate : '',
      physicianLastVisit: String(r.physicianLastVisit || p.physicianLastVisit || ''),
      visitStartTime: String(r.visitStartTime || r.timeIn || r.startTime || ''),
      visitEndTime: String(r.visitEndTime || r.timeOut || r.endTime || ''),
      surcharge: String(r.surcharge || ''),
      mileage: String(r.mileage || ''),
      travelStartTime: String(r.travelStartTime || ''),
      travelEndTime: String(r.travelEndTime || ''),
      primaryDx,
      secondaryDx,
      vitals: {
        temperature: vitals.temperature || vitals.temp || '',
        temperatureRoute: vitals.temperatureRoute || vitals.tempRoute || '',
        o2Saturation: vitals.o2Saturation || vitals.o2Sat || '',
        o2Method: vitals.o2Method || '',
        pulseRate: vitals.pulseRate || vitals.pulse || '',
        pulseLocation: vitals.pulseLocation || '',
        bpSittingLeft: vitals.bpSittingLeft || vitals.bp || '',
        respirations: vitals.respirations || vitals.resp || '',
        randomBloodSugar: vitals.randomBloodSugar || vitals.bloodSugar || '',
      },
      assessment: extra.assessment || extra,
      interventions: String(r.interventions || extra.interventions || r.orderContent || ''),
      responseToCare: String(r.responseToCare || extra.responseToCare || ''),
      medicalNecessity: String(r.medicalNecessity || extra.medicalNecessity || ''),
      visitNarrative: String(r.visitNarrative || extra.visitNarrative || r.comments || r.notes || r.description || ''),
      signedBy: String(r.clinicianSignature || r.signedBy || item.userName || ''),
      signedDate: String(r.signatureDate || (item.eventDate !== '—' ? item.eventDate : '')).slice(0, 10),
      signedTime: String(r.signatureTime || r.visitEndTime || ''),
    };
  };

  const handlePrintItems = (items: PrintQueueItem[]) => {
    if (items.length === 0) {
      showToast('No items available to print.');
      return;
    }
    openClinicalPrintWindow(items.map(toClinicalRecord));
    showToast(`Opened print view for ${items.length} record(s).`);
  };

  const handleExportToExcel = () => {
    const headers = ['Patient Name', 'Event Date', 'Task', 'Status', 'User Name'];
    const rows = filteredItems.map((i) => [
      `"${i.patientName}"`,
      `"${i.eventDate}"`,
      `"${i.task}"`,
      `"${i.status}"`,
      `"${i.userName}"`,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Print_Queue_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Print Queue exported to Excel.');
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-pearl-100 font-sans text-slate-900 transition-colors dark:bg-charcoal-900 dark:text-slate-100">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-600 px-4 py-3 text-xs font-semibold text-white shadow-xl animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="h-4 w-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Contextual Header Strip */}
      <div className="flex min-h-[56px] shrink-0 items-center justify-between gap-3 border-b border-pearl-200/90 bg-white/80 px-4 py-2.5 backdrop-blur-xl dark:border-charcoal-700/80 dark:bg-charcoal-900/80 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-pearl-200 bg-pearl-50 text-slate-600 shadow-2xs transition hover:border-rose-300 hover:text-rose-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-300 cursor-pointer"
            title="Return to Dashboard"
            aria-label="Return to Dashboard"
          >
            <ArrowLeft size={15} />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                CareOrbit Home Health
              </span>
              <span className="font-light text-slate-300 dark:text-charcoal-600">/</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                View
              </span>
              <span className="font-light text-slate-300 dark:text-charcoal-600">/</span>
              <span className="truncate text-xs font-black text-slate-950 dark:text-white">
                Print Queue
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Centralized Agency Batch Print & Document Archival Queue
              </span>
              <span>•</span>
              <span className="truncate">{organization.name}</span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={async () => {
              await Promise.all([refreshDashboardData(), loadPatientTasks()]);
              showToast('Print queue refreshed from database.');
            }}
            className="flex h-8 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-pearl-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw size={13} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const target =
                selectedIds.size > 0
                  ? filteredItems.filter((i) => selectedIds.has(i.id))
                  : filteredItems;
              handlePrintItems(target);
            }}
            className="flex h-8 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-pearl-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            <Printer size={13} />
            <span>Print All</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-4">
        {/* Single Row Filter & Actions Bar matching screenshot media_1794161408754_91471a40.jpg */}
        <div className="rounded-2xl border border-pearl-200/80 bg-white/95 px-4 py-3 shadow-sm backdrop-blur-md dark:border-charcoal-700/80 dark:bg-charcoal-800/95 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Left Filters */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Branch */}
              <div className="flex h-9 items-center gap-1.5 rounded-xl border border-pearl-300 bg-white px-3 shadow-2xs dark:border-charcoal-600 dark:bg-charcoal-750">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Branch:</span>
                <select
                  value={selectedBranch}
                  onChange={(e) => setSelectedBranch(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none dark:text-slate-200 cursor-pointer"
                >
                  <option value="All">All</option>
                  {branches.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>

              {/* Date Range */}
              <div className="flex h-9 items-center gap-1.5 rounded-xl border border-pearl-300 bg-white px-3 shadow-2xs dark:border-charcoal-600 dark:bg-charcoal-750">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Date:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none dark:text-slate-200 cursor-pointer"
                />
                <span className="text-slate-400 font-bold">To:</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none dark:text-slate-200 cursor-pointer"
                />
              </div>

              <button
                type="button"
                onClick={async () => {
                  await Promise.all([refreshDashboardData(), loadPatientTasks()]);
                  showToast(`Generated ${filteredItems.length} print queue item(s).`);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 px-4 text-xs font-bold text-white shadow-sm transition active:scale-95 cursor-pointer"
              >
                Generate
              </button>
            </div>

            {/* Right Buttons: Export to Excel */}
            <div className="ml-auto flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportToExcel}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 px-4 text-xs font-bold text-white shadow-sm transition active:scale-95 cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Export to Excel
              </button>
            </div>
          </div>

          {/* Grouping Pills matching authentic layout */}
          <div className="mt-3 flex flex-wrap items-center gap-2 pt-2.5 border-t border-pearl-200/70 dark:border-charcoal-700/70">
            {(['Patient', 'Date', 'Task', 'Clinician'] as GroupByOption[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setGroupBy(option)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  groupBy === option
                    ? 'bg-rose-700 text-white shadow-2xs'
                    : 'border border-pearl-300 bg-white text-slate-700 hover:bg-pearl-100 dark:border-charcoal-600 dark:bg-charcoal-700 dark:text-slate-200'
                }`}
              >
                Group By {option}
              </button>
            ))}
          </div>
        </div>

        {/* Table Card with Accordion Group matching screenshot */}
        <div className="overflow-hidden rounded-2xl border border-pearl-200/80 bg-white shadow-sm dark:border-charcoal-700/80 dark:bg-charcoal-800">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-pearl-200 bg-pearl-100/80 text-[11px] font-bold text-slate-600 uppercase tracking-wider dark:border-charcoal-700 dark:bg-charcoal-750 dark:text-slate-300">
                  <th className="py-3 px-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={selectedIds.size === filteredItems.length && filteredItems.length > 0}
                      onChange={handleToggleSelectAll}
                      className="accent-rose-700 rounded"
                    />
                  </th>
                  <th className="py-3 px-3">Patient Name</th>
                  <th className="py-3 px-3">Event Date</th>
                  <th className="py-3 px-3">Task</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Assigned To</th>
                  <th className="py-3 px-3 text-center">Print</th>
                </tr>
              </thead>
              <tbody>
                {groupedItems.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-16 text-center text-xs text-slate-400">
                      {isLoadingTasks
                        ? 'Loading patient tasks and print queue...'
                        : 'No printable tasks or orders found for the selected filters.'}
                    </td>
                  </tr>
                ) : (
                  groupedItems.map(([groupLabel, groupRows]) => {
                    const isOpen = !collapsedGroups.has(groupLabel);
                    return (
                      <React.Fragment key={groupLabel}>
                        <tr className="border-b border-pearl-200 bg-pearl-50 dark:border-charcoal-700 dark:bg-charcoal-750">
                          <td colSpan={7} className="py-2 px-3">
                            <button
                              type="button"
                              onClick={() => toggleGroup(groupLabel)}
                              className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-white hover:text-rose-700 cursor-pointer"
                            >
                              {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                              <span>{groupLabel}</span>
                              <span className="ml-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                                {groupRows.length}
                              </span>
                            </button>
                          </td>
                        </tr>

                        {isOpen &&
                          groupRows.map((item) => {
                            const isSelected = selectedIds.has(item.id);
                            return (
                              <tr
                                key={item.id}
                                className={`border-b border-pearl-100 transition hover:bg-rose-50/30 dark:border-charcoal-700 dark:hover:bg-rose-950/20 ${
                                  isSelected ? 'bg-rose-50/40 dark:bg-rose-950/30' : ''
                                }`}
                              >
                                <td className="py-3 px-3 text-center">
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => handleToggleSelectItem(item.id)}
                                    className="accent-rose-700 rounded"
                                  />
                                </td>
                                <td
                                  onClick={() => onSelectPatient?.(item.patientName)}
                                  className="py-3 px-3 font-bold text-rose-700 hover:text-rose-800 cursor-pointer hover:underline"
                                >
                                  {item.patientName}
                                </td>
                                <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{item.eventDate}</td>
                                <td className="py-3 px-3 font-semibold text-slate-800 dark:text-slate-200">
                                  {item.task}
                                </td>
                                <td className="py-3 px-3">
                                  <span className="rounded-full bg-pearl-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-charcoal-700 dark:text-slate-300">
                                    {item.status}
                                  </span>
                                </td>
                                <td className="py-3 px-3 text-slate-700 dark:text-slate-300">{item.userName}</td>
                                <td className="py-3 px-3 text-center">
                                  <button
                                    type="button"
                                    title="Print Task"
                                    onClick={() => handlePrintItems([item])}
                                    className="text-slate-500 hover:text-rose-700 p-1 rounded hover:bg-pearl-100 dark:hover:bg-charcoal-700 cursor-pointer"
                                  >
                                    <Printer size={14} />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Bottom Action Bar matching screenshot */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-pearl-200 bg-pearl-50/70 px-5 py-3 dark:border-charcoal-700 dark:bg-charcoal-750">
            <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Total: {filteredItems.length}
            </div>

            <button
              type="button"
              onClick={handleMarkAsPrinted}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-rose-700 hover:bg-rose-800 px-6 text-xs font-bold text-white shadow-sm transition active:scale-95 cursor-pointer"
            >
              <Check size={14} />
              Mark As Printed
            </button>

            <div className="text-xs text-slate-500 dark:text-slate-400">
              {selectedIds.size} of {filteredItems.length} selected
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

