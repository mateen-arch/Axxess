import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  Info,
  Calendar,
  ChevronDown,
  X,
  Check,
  FileSpreadsheet,
  ArrowLeft,
  Download,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

interface ReportCenterViewProps {
  onBack?: () => void;
  onNavigate?: (tabId: string) => void;
  brandTitle?: string;
}

type ReportCategoryKey = 'patient' | 'scheduled' | 'employee';
type ReportRoute =
  | 'center'
  | 'patient-schedule'
  | 'frequency-watch'
  | 'huv-sfv-status'
  | 'employee-schedule';

interface ReportDef {
  id: string;
  name: string;
  category: ReportCategoryKey;
  description: string;
  route: Exclude<ReportRoute, 'center'>;
}

const REPORT_LIST: ReportDef[] = [
  {
    id: 'patient-schedule',
    name: 'Patient Schedule',
    category: 'patient',
    description: 'View scheduled visits, tasks, and statuses for selected patients.',
    route: 'patient-schedule',
  },
  {
    id: 'frequency-watch',
    name: 'Frequency Watch',
    category: 'patient',
    description: 'Checks whether patients are receiving visits at their ordered frequency.',
    route: 'frequency-watch',
  },
  {
    id: 'huv-sfv-status',
    name: 'HUV and SFV Status Report',
    category: 'patient',
    description: 'Shows the status (Completed, Due, Overdue) of HUV and SFV visits.',
    route: 'huv-sfv-status',
  },
  {
    id: 'employee-schedule',
    name: 'Employee Schedule',
    category: 'employee',
    description: 'View scheduled visits, tasks, and statuses for selected employees.',
    route: 'employee-schedule',
  },
];

const PANELS: Array<{ key: ReportCategoryKey; title: string }> = [
  { key: 'patient', title: 'Patient Reports' },
  { key: 'scheduled', title: 'Scheduled Reports' },
  { key: 'employee', title: 'Employee Reports' },
];

interface MultiSelectProps {
  label: string;
  allLabel: string;
  options: Array<{ value: string; label: string }>;
  selected: string[];
  onChange: (next: string[]) => void;
}

const MultiSelectDropdown: React.FC<MultiSelectProps> = ({
  label,
  allLabel,
  options,
  selected,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const displayLabel = useMemo(() => {
    if (selected.length === 0 || selected.length === options.length) {
      return allLabel;
    }
    if (selected.length === 1) {
      const found = options.find((o) => o.value === selected[0]);
      return found ? found.label : `${selected.length} selected`;
    }
    return `${selected.length} selected`;
  }, [selected, options, allLabel]);

  const toggleOption = (val: string) => {
    if (selected.includes(val)) {
      onChange(selected.filter((v) => v !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  return (
    <div ref={ref} className="relative">
      <label className="block text-xs font-semibold text-slate-700 mb-1.5">{label}</label>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 hover:border-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
      >
        <span className="truncate">{displayLabel}</span>
        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 ml-2" />
      </button>
      {open && (
        <div className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-56 overflow-y-auto py-1">
          <button
            type="button"
            onClick={() => onChange([])}
            className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 border-b border-slate-100"
          >
            <span>{allLabel}</span>
            {selected.length === 0 && <Check className="w-3.5 h-3.5 text-rose-600" />}
          </button>
          {options.length === 0 ? (
            <div className="px-3 py-2 text-xs text-slate-400">No options available</div>
          ) : (
            options.map((opt) => {
              const isChecked = selected.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleOption(opt.value)}
                  className="w-full flex items-center justify-between px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 text-left"
                >
                  <span className="truncate">{opt.label}</span>
                  {isChecked && <Check className="w-3.5 h-3.5 text-rose-600 shrink-0 ml-2" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

interface PersonSearchInputProps {
  label: string;
  placeholder: string;
  candidates: Array<{ id: string; name: string }>;
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}

const PersonSearchInput: React.FC<PersonSearchInputProps> = ({
  label,
  placeholder,
  candidates,
  selectedIds,
  onChange,
}) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return candidates.slice(0, 20);
    return candidates.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 20);
  }, [candidates, query]);

  const togglePerson = (id: string) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  return (
    <div ref={ref} className="relative">
      <label className="block text-xs font-semibold text-slate-700 mb-1.5">{label}</label>
      <div className="flex">
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-l-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
        />
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-r-lg flex items-center justify-center shrink-0"
          title="Search"
        >
          <Search className="w-4 h-4" />
        </button>
      </div>
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1.5">
          {selectedIds.map((id) => {
            const person = candidates.find((c) => c.id === id);
            if (!person) return null;
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-xs bg-rose-50 text-rose-700 border border-rose-200 rounded-full"
              >
                {person.name}
                <button
                  type="button"
                  onClick={() => togglePerson(id)}
                  className="hover:text-rose-900"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}
      {open && (
        <div className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto py-1">
          {filtered.length === 0 ? (
            <div className="px-3 py-2 text-xs text-slate-400">No matches found</div>
          ) : (
            filtered.map((person) => {
              const isSelected = selectedIds.includes(person.id);
              return (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => togglePerson(person.id)}
                  className="w-full flex items-center justify-between px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 text-left"
                >
                  <span className="truncate">{person.name}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-rose-600 shrink-0 ml-2" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

function downloadCsvReport(filename: string, headers: string[], rows: string[][]) {
  const escape = (val: string) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const ReportCenterView: React.FC<ReportCenterViewProps> = () => {
  const { organization, patients, clinicians, visits, employeeVisits } = useHealthcare();
  const branches = useAgencyBranches();

  const [activeRoute, setActiveRoute] = useState<ReportRoute>('center');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeInfoId, setActiveInfoId] = useState<string | null>(null);

  // Shared form state
  const [viewType, setViewType] = useState('');
  const [selectedOrgs, setSelectedOrgs] = useState<string[]>([]);
  const [selectedBranches, setSelectedBranches] = useState<string[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [selectedPeople, setSelectedPeople] = useState<string[]>([]);
  const [selectedDisciplines, setSelectedDisciplines] = useState<string[]>([]);
  const [selectedVisitTypes, setSelectedVisitTypes] = useState<string[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reportFormat, setReportFormat] = useState<'Excel' | 'PDF'>('Excel');

  // Validation & feedback
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [generatedBanner, setGeneratedBanner] = useState<string | null>(null);

  const orgOptions = useMemo(() => {
    const name = organization?.name || 'CareOrbit Agency';
    return [{ value: organization?.id || 'default-org', label: name }];
  }, [organization]);

  const branchOptions = useMemo(() => {
    if (selectedOrgs.length > 0 && organization?.id && !selectedOrgs.includes(organization.id)) {
      return [];
    }
    return branches.map((b) => ({ value: b, label: b }));
  }, [branches, selectedOrgs, organization]);

  const patientCandidates = useMemo(
    () =>
      patients.map((p) => ({
        id: p.id,
        name: `${p.firstName} ${p.lastName}`.trim() || p.mrn || 'Unnamed Patient',
      })),
    [patients]
  );

  const employeeCandidates = useMemo(
    () =>
      clinicians.map((c) => ({
        id: c.id,
        name: c.name || 'Unnamed Employee',
      })),
    [clinicians]
  );

  const resetForm = () => {
    setViewType('');
    setSelectedOrgs([]);
    setSelectedBranches([]);
    setSelectedStatuses([]);
    setSelectedPeople([]);
    setSelectedDisciplines([]);
    setSelectedVisitTypes([]);
    setStartDate('');
    setEndDate('');
    setReportFormat('Excel');
    setTouched({});
    setSubmitted(false);
    setGeneratedBanner(null);
  };

  const openReport = (route: Exclude<ReportRoute, 'center'>) => {
    resetForm();
    setActiveRoute(route);
  };

  const filteredReportsByCategory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const map: Record<ReportCategoryKey, ReportDef[]> = {
      patient: [],
      scheduled: [],
      employee: [],
    };
    for (const r of REPORT_LIST) {
      if (!q || r.name.toLowerCase().includes(q)) {
        map[r.category].push(r);
      }
    }
    return map;
  }, [searchQuery]);

  const handleGenerate = () => {
    setSubmitted(true);
    const needsView = activeRoute === 'employee-schedule' || activeRoute === 'patient-schedule';
    const needsEndDate = activeRoute === 'frequency-watch' || activeRoute === 'huv-sfv-status';

    if (needsView && !viewType) return;
    if (!startDate) return;
    if (needsEndDate && !endDate) return;

    const titleMap: Record<Exclude<ReportRoute, 'center'>, string> = {
      'employee-schedule': 'Employee Schedule',
      'patient-schedule': 'Patient Schedule',
      'frequency-watch': 'Frequency Watch',
      'huv-sfv-status': 'HUV and SFV Status Report',
    };
    const reportTitle = titleMap[activeRoute as Exclude<ReportRoute, 'center'>];

    const allVisits: any[] = (employeeVisits && employeeVisits.length > 0) ? employeeVisits : (visits || []);
    const filtered = allVisits.filter((v) => {
      if (selectedPeople.length > 0) {
        const matchId = activeRoute === 'employee-schedule' ? (v.clinicianId || v.employeeId) : v.patientId;
        if (!matchId || !selectedPeople.includes(matchId)) return false;
      }
      if (selectedStatuses.length > 0) {
        const st = String(v.status || 'scheduled').toLowerCase();
        if (!selectedStatuses.some((s) => s.toLowerCase() === st)) return false;
      }
      return true;
    });

    let headers: string[] = ['Patient', 'Employee', 'Visit / Discipline', 'Scheduled Date', 'Status'];
    let rows: string[][] = [];

    if (activeRoute === 'huv-sfv-status') {
      headers = ['Patient', 'Visit Type (HUV/SFV)', 'Employee', 'Scheduled Date', 'Status'];
      const huvSfvRows = filtered.filter((v) => {
        const vt = String(v.visitType || v.taskName || '').toUpperCase();
        if (!vt.includes('HUV') && !vt.includes('SFV')) return false;
        if (selectedVisitTypes.length > 0 && !selectedVisitTypes.some((t) => vt.includes(t))) return false;
        return true;
      });
      rows = huvSfvRows.map((v) => [
        v.patientName || '',
        v.visitType || v.taskName || '',
        v.clinicianName || v.employeeName || 'Unassigned',
        v.scheduledDate || v.date || '',
        v.status || '',
      ]);
    } else if (activeRoute === 'frequency-watch') {
      headers = ['Patient', 'Discipline', 'Scheduled Visits', 'Completed Visits', 'Missed Visits', 'Compliance Status'];
      const grouped = new Map<string, { patient: string; disc: string; total: number; completed: number; missed: number }>();
      for (const v of filtered) {
        const disc = String(v.visitType || v.taskName || 'Skilled Nursing');
        if (selectedDisciplines.length > 0 && !selectedDisciplines.some((d) => disc.toUpperCase().includes(d.toUpperCase()))) {
          continue;
        }
        const key = `${v.patientName || 'Unknown'}__${disc}`;
        const cur = grouped.get(key) || { patient: v.patientName || 'Unknown', disc, total: 0, completed: 0, missed: 0 };
        cur.total += 1;
        if (v.status === 'completed') cur.completed += 1;
        if (v.status === 'missed') cur.missed += 1;
        grouped.set(key, cur);
      }
      rows = Array.from(grouped.values()).map((g) => [
        g.patient,
        g.disc,
        String(g.total),
        String(g.completed),
        String(g.missed),
        g.missed > 0 ? 'Attention Needed' : 'On Track',
      ]);
    } else if (activeRoute === 'employee-schedule') {
      headers = ['Employee', 'Patient', 'Visit Type', 'Scheduled Date', 'Time Slot', 'Status'];
      rows = filtered
        .filter((v) => String(v.clinicianName || v.employeeName || '').toLowerCase() !== 'unassigned')
        .map((v) => [
          v.clinicianName || v.employeeName || '',
          v.patientName || '',
          v.visitType || v.taskName || '',
          v.scheduledDate || v.date || '',
          v.timeSlot || v.startTime || '',
          v.status || '',
        ]);
    } else {
      headers = ['Patient', 'Employee', 'Visit Type', 'Scheduled Date', 'Time Slot', 'Status'];
      rows = filtered.map((v) => [
        v.patientName || '',
        v.clinicianName || v.employeeName || 'Unassigned',
        v.visitType || v.taskName || '',
        v.scheduledDate || v.date || '',
        v.timeSlot || v.startTime || '',
        v.status || '',
      ]);
    }

    if (reportFormat === 'Excel') {
      downloadCsvReport(
        `${activeRoute}-${startDate}.csv`,
        headers,
        rows.length > 0 ? rows : [['No matching records in selected range', ...headers.slice(1).map(() => '')]]
      );
      setGeneratedBanner(`${reportTitle} generated and downloaded (${reportFormat}).`);
    } else {
      window.print();
      setGeneratedBanner(`${reportTitle} opened for ${reportFormat} output.`);
    }
  };

  if (activeRoute === 'center') {
    return (
      <div className="p-6 max-w-7xl mx-auto space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Report Center</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Generate and export patient, scheduling, and employee compliance reports • {organization?.name || 'CareOrbit Agency'}
              </p>
            </div>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search reports by name..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {PANELS.map((panel) => {
            const items = filteredReportsByCategory[panel.key];
            return (
              <div
                key={panel.key}
                className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col"
              >
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
                  <h2 className="text-sm font-bold text-slate-800">{panel.title}</h2>
                </div>
                <div className="divide-y divide-slate-100 flex-1">
                  {items.length === 0 ? (
                    <div className="px-4 py-8 text-center text-sm text-slate-500">
                      No reports match your search.
                    </div>
                  ) : (
                    items.map((rep, idx) => (
                      <div
                        key={rep.id}
                        className={`px-4 py-3 flex items-center justify-between gap-2 ${
                          idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'
                        } hover:bg-rose-50/40 transition-colors`}
                      >
                        <button
                          type="button"
                          onClick={() => openReport(rep.route)}
                          className="text-sm font-medium text-slate-800 hover:text-rose-600 text-left flex-1"
                        >
                          {rep.name}
                        </button>
                        {panel.key === 'patient' && (
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() =>
                                setActiveInfoId((prev) => (prev === rep.id ? null : rep.id))
                              }
                              title={rep.description}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded-full"
                              aria-label={`Info about ${rep.name}`}
                            >
                              <Info className="w-4 h-4" />
                            </button>
                            {activeInfoId === rep.id && (
                              <div className="absolute right-0 z-20 mt-1 w-64 p-2.5 bg-slate-900 text-white text-xs rounded-lg shadow-lg">
                                {rep.description}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const isScheduleReport =
    activeRoute === 'employee-schedule' || activeRoute === 'patient-schedule';
  const isFrequencyWatch = activeRoute === 'frequency-watch';
  const isHuvSfv = activeRoute === 'huv-sfv-status';

  const pageTitle =
    activeRoute === 'employee-schedule'
      ? 'Employee Schedule'
      : activeRoute === 'patient-schedule'
      ? 'Patient Schedule'
      : activeRoute === 'frequency-watch'
      ? 'Frequency Watch'
      : 'HUV and SFV Status Report';

  const showViewError = isScheduleReport && (submitted || touched.viewType) && !viewType;
  const showStartDateError = (submitted || touched.startDate) && !startDate;
  const showEndDateError =
    (isFrequencyWatch || isHuvSfv) && (submitted || touched.endDate) && !endDate;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-bold text-slate-900">{pageTitle}</h1>
        <button
          type="button"
          onClick={() => setActiveRoute('center')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
        >
          <ArrowLeft className="w-4 h-4" />
          Report Center
        </button>
      </div>

      {generatedBanner && (
        <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded-lg flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Download className="w-4 h-4" />
            {generatedBanner}
          </span>
          <button
            type="button"
            onClick={() => setGeneratedBanner(null)}
            className="text-emerald-700 hover:text-emerald-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {isScheduleReport && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                View <span className="text-rose-600">*</span>
              </label>
              <select
                value={viewType}
                onChange={(e) => setViewType(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, viewType: true }))}
                className={`w-full px-3 py-2 text-sm bg-white border rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500/20 ${
                  showViewError ? 'border-rose-500' : 'border-slate-300 focus:border-rose-500'
                }`}
              >
                <option value="">Select View Type</option>
                <option value="Daily">Daily</option>
                <option value="Weekly">Weekly</option>
                <option value="Monthly">Monthly</option>
              </select>
              {showViewError && (
                <p className="mt-1 text-xs text-rose-600">View type is required.</p>
              )}
            </div>
          )}

          {isHuvSfv && (
            <MultiSelectDropdown
              label="Visit Type"
              allLabel="Visit Types: All"
              options={[
                { value: 'HUV', label: 'HUV' },
                { value: 'SFV', label: 'SFV' },
              ]}
              selected={selectedVisitTypes}
              onChange={setSelectedVisitTypes}
            />
          )}

          <MultiSelectDropdown
            label="Organization"
            allLabel="Organizations: All"
            options={orgOptions}
            selected={selectedOrgs}
            onChange={(next) => {
              setSelectedOrgs(next);
              setSelectedBranches([]);
            }}
          />

          <MultiSelectDropdown
            label="Branch"
            allLabel="Branches: All"
            options={branchOptions}
            selected={selectedBranches}
            onChange={setSelectedBranches}
          />

          {isScheduleReport && (
            <MultiSelectDropdown
              label="Task Status"
              allLabel="Task Status: All"
              options={[
                { value: 'Scheduled', label: 'Scheduled' },
                { value: 'Completed', label: 'Completed' },
                { value: 'In Progress', label: 'In Progress' },
                { value: 'Missed', label: 'Missed' },
              ]}
              selected={selectedStatuses}
              onChange={setSelectedStatuses}
            />
          )}

          {isHuvSfv && (
            <MultiSelectDropdown
              label="Status"
              allLabel="Status: All"
              options={[
                { value: 'Completed', label: 'Completed' },
                { value: 'Due', label: 'Due' },
                { value: 'Overdue', label: 'Overdue' },
              ]}
              selected={selectedStatuses}
              onChange={setSelectedStatuses}
            />
          )}

          {activeRoute === 'employee-schedule' ? (
            <PersonSearchInput
              label="Employees"
              placeholder="Search for Employee by Name"
              candidates={employeeCandidates}
              selectedIds={selectedPeople}
              onChange={setSelectedPeople}
            />
          ) : (
            <PersonSearchInput
              label="Patients"
              placeholder="Search for Patient by Name"
              candidates={patientCandidates}
              selectedIds={selectedPeople}
              onChange={setSelectedPeople}
            />
          )}

          {isFrequencyWatch && (
            <MultiSelectDropdown
              label="Discipline"
              allLabel="Disciplines: All"
              options={[
                { value: 'RN', label: 'RN' },
                { value: 'PT', label: 'PT' },
                { value: 'OT', label: 'OT' },
                { value: 'ST', label: 'ST' },
                { value: 'HHA', label: 'HHA' },
              ]}
              selected={selectedDisciplines}
              onChange={setSelectedDisciplines}
            />
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Start Date <span className="text-rose-600">*</span>
            </label>
            <div className="relative">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, startDate: true }))}
                placeholder="Select Start Date"
                className={`w-full px-3 py-2 text-sm bg-white border rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500/20 ${
                  showStartDateError ? 'border-rose-500' : 'border-slate-300 focus:border-rose-500'
                }`}
              />
            </div>
            {showStartDateError && (
              <p className="mt-1 text-xs text-rose-600">Start Date is required.</p>
            )}
          </div>

          {(isFrequencyWatch || isHuvSfv) && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                End Date <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, endDate: true }))}
                  className={`w-full px-3 py-2 text-sm bg-white border rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500/20 ${
                    showEndDateError ? 'border-rose-500' : 'border-slate-300 focus:border-rose-500'
                  }`}
                />
              </div>
              {showEndDateError && (
                <p className="mt-1 text-xs text-rose-600">End Date is required.</p>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Report Format
            </label>
            <select
              value={reportFormat}
              onChange={(e) => setReportFormat(e.target.value as 'Excel' | 'PDF')}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
            >
              <option value="Excel">Excel</option>
              <option value="PDF">PDF</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-sm"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Generate Report
          </button>
          <button
            type="button"
            onClick={resetForm}
            className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
          >
            Clear
          </button>
        </div>
      </div>
    </div>
  );
};
