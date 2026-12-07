import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Search,
  Plus,
  FileSpreadsheet,
  RefreshCw,
  Printer,
  Calendar,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';

interface InfectionLogsListViewProps {
  onBack: () => void;
  onNewInfectionLog?: () => void;
}

export const InfectionLogsListView: React.FC<InfectionLogsListViewProps> = ({
  onBack,
  onNewInfectionLog,
}) => {
  const { organization, patients, infectionLogs, refreshDashboardData } = useHealthcare();

  const [localLogs, setLocalLogs] = useState<any[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [selectedTag, setSelectedTag] = useState('Select Option');
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const loadInfectionLogs = useCallback(async () => {
    try {
      const rows = await api.getInfectionLogs();
      if (Array.isArray(rows)) setLocalLogs(rows);
    } catch (err) {
      console.error('Failed to load infection logs:', err);
    }
  }, []);

  useEffect(() => {
    void loadInfectionLogs();
  }, [loadInfectionLogs, infectionLogs]);

  const combinedLogs = useMemo(() => {
    const map = new Map<string, any>();
    [...(infectionLogs || []), ...localLogs].forEach((row) => {
      if (row?.id) map.set(String(row.id), row);
    });
    return Array.from(map.values());
  }, [infectionLogs, localLogs]);

  const filteredInfections = useMemo(() => {
    return combinedLogs.filter((inf) => {
      const infStatus = inf.resolved ? 'Resolved' : 'Active';
      if (selectedStatus !== 'All' && infStatus !== selectedStatus) return false;
      const infDate = String(inf.dateOfInfection || '').slice(0, 10);
      if (startDate && infDate && infDate < startDate) return false;
      if (endDate && infDate && infDate > endDate) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesPatient = String(inf.patientName || '').toLowerCase().includes(q);
        const matchesType = String(inf.infectionType || '').toLowerCase().includes(q);
        const matchesSite = String(inf.infectionSite || '').toLowerCase().includes(q);
        const matchesPhysician = String(inf.physicianName || '').toLowerCase().includes(q);
        const matchesPathogen = String(inf.pathogen || '').toLowerCase().includes(q);
        if (!matchesPatient && !matchesType && !matchesSite && !matchesPhysician && !matchesPathogen) {
          return false;
        }
      }
      return true;
    });
  }, [combinedLogs, selectedStatus, startDate, endDate, searchQuery]);

  const handleExportToExcel = () => {
    const headers = ['Patient Name', 'Branch', 'Physician', 'Type of Infection', 'Infection Date', 'Precautions'];
    const rows = filteredInfections.map((inf) => {
      const pat = patients.find((p) => String(p.id) === String(inf.patientId) || p.mrn === inf.mrn);
      return [
        `"${inf.patientName || ''}"`,
        `"${pat?.branch || organization.name || 'Main Branch'}"`,
        `"${inf.physicianName || pat?.attendingPhysician || ''}"`,
        `"${inf.infectionType || ''}"`,
        `"${String(inf.dateOfInfection || '').slice(0, 10)}"`,
        `"${inf.precautions || ''}"`,
      ];
    });
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `CareOrbit_Infections_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Exported infections log to Excel.');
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
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Lists
              </span>
              <span className="font-light text-slate-300 dark:text-charcoal-600">/</span>
              <span className="truncate text-xs font-black text-slate-950 dark:text-white">
                Infection List
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Surveillance, Antibiotic Tracking & Infection Control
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
              await Promise.all([loadInfectionLogs(), refreshDashboardData()]);
              showToast('Infections log refreshed.');
            }}
            className="flex h-8 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-pearl-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw size={13} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex h-8 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-pearl-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            <Printer size={13} />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-4">
        {/* Single Row Filter & Actions Bar */}
        <div className="rounded-2xl border border-pearl-200/80 bg-white/95 px-4 py-3 shadow-sm backdrop-blur-md dark:border-charcoal-700/80 dark:bg-charcoal-800/95 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Left Filters */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Date Range */}
              <div className="flex items-center gap-1.5 rounded-xl border border-pearl-300 bg-white px-3 py-1 text-xs shadow-2xs dark:border-charcoal-600 dark:bg-charcoal-750">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-transparent font-medium text-slate-700 focus:outline-none dark:text-slate-200"
                />
                <span className="text-slate-400 font-bold">-</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-transparent font-medium text-slate-700 focus:outline-none dark:text-slate-200"
                />
              </div>

              {/* Status */}
              <div className="flex h-9 items-center gap-1.5 rounded-xl border border-pearl-300 bg-white px-3 shadow-2xs dark:border-charcoal-600 dark:bg-charcoal-750">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status:</span>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none dark:text-slate-200 cursor-pointer"
                >
                  <option value="Active">Active</option>
                  <option value="Resolved">Resolved</option>
                  <option value="All">All</option>
                </select>
              </div>

              {/* Tags */}
              <div className="flex h-9 items-center gap-1.5 rounded-xl border border-pearl-300 bg-white px-3 shadow-2xs dark:border-charcoal-600 dark:bg-charcoal-750">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tags:</span>
                <select
                  value={selectedTag}
                  onChange={(e) => setSelectedTag(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none dark:text-slate-200 cursor-pointer"
                >
                  <option value="Select Option">Select Option</option>
                  <option value="Hospital Acquired">Hospital Acquired</option>
                  <option value="Catheter Related">Catheter Related</option>
                </select>
              </div>
            </div>

            {/* Right Actions */}
            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              <button
                type="button"
                onClick={onNewInfectionLog}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 px-3.5 text-xs font-bold text-white shadow-sm transition active:scale-95 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                New Infection Log
              </button>
              <button
                type="button"
                onClick={handleExportToExcel}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 px-3.5 text-xs font-bold text-white shadow-sm transition active:scale-95 cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Export to Excel
              </button>
            </div>
          </div>
        </div>

        {/* Search Bar - Separate compact row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search infections by organism, patient, site..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 w-full rounded-xl border border-pearl-300 bg-white pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 shadow-2xs focus:border-rose-500 focus:outline-none dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-100"
            />
          </div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {filteredInfections.length} active infection control surveillance report{filteredInfections.length === 1 ? '' : 's'}
          </div>
        </div>

        {/* Infections Table / Empty State matching Screenshot 10 */}
        <div className="overflow-hidden rounded-2xl border border-pearl-200/80 bg-white/95 shadow-sm backdrop-blur-md dark:border-charcoal-700/80 dark:bg-charcoal-800/95">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[780px]">
            <thead>
              <tr className="border-b border-pearl-200 bg-pearl-100/70 text-[11px] font-bold text-slate-600 dark:border-charcoal-700 dark:bg-charcoal-750 dark:text-slate-300 whitespace-nowrap">
                <th className="py-2.5 px-4 w-48">Patient Name</th>
                <th className="py-2.5 px-4 w-44">Branch</th>
                <th className="py-2.5 px-4 w-44">Physician</th>
                <th className="py-2.5 px-4">Type of Infection</th>
                <th className="py-2.5 px-4 w-32">Infection Date</th>
                <th className="py-2.5 px-3 w-28">Tags</th>
                <th className="py-2.5 pr-6 text-right w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pearl-100 dark:divide-charcoal-750">
              {filteredInfections.length > 0 ? (
                filteredInfections.map((inf) => {
                  const pat = patients.find((p) => String(p.id) === String(inf.patientId) || p.mrn === inf.mrn);
                  return (
                    <tr key={inf.id} className="hover:bg-pearl-50/60 dark:hover:bg-charcoal-750/50 transition-colors">
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                        {inf.patientName || 'Unknown Patient'}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {pat?.branch || organization.name || 'Main Branch'}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-200">
                        {inf.physicianName || pat?.attendingPhysician || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex rounded-lg border border-rose-200 bg-rose-50 px-2 py-0.5 font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                          {inf.infectionType || inf.infectionSite || 'Clinical Infection'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {String(inf.dateOfInfection || '').slice(0, 10) || '—'}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300 truncate max-w-[160px]">
                        {inf.precautions || 'Standard'}
                      </td>
                      <td className="py-3 pr-6 text-right">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          inf.resolved
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                        }`}>
                          {inf.resolved ? 'Resolved' : 'Active'}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-24 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center justify-center text-center">
                      <ShieldAlert className="h-10 w-10 text-slate-300 dark:text-charcoal-600 mb-2" />
                      <h2 className="text-base font-bold text-slate-700 dark:text-slate-200">
                        No Infection Found.
                      </h2>
                      <p className="mt-1 text-xs text-slate-400">
                        There are currently no active or historical infection control reports recorded.
                      </p>
                      <button
                        type="button"
                        onClick={onNewInfectionLog}
                        className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-rose-800 transition active:scale-95 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Create New Infection Log
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          </div>
        </div>
      </div>
    </div>
  );
};

