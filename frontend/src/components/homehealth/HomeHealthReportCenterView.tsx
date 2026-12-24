import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronRight,
  FileText,
  Filter,
  RefreshCw,
  Search,
  Users,
  UserCheck,
  Activity,
  FileSpreadsheet,
  CheckCircle2,
  Play,
} from 'lucide-react';
import { api } from '../../services/api';
import { useHealthcare } from '../../context/HealthcareContext';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

interface ReportCenterViewProps {
  onBack?: () => void;
  onNavigate?: (tabId: string) => void;
  brandTitle?: string;
}

type ReportCategoryKey = 'patient' | 'schedule' | 'employee';

interface StaticReportDef {
  id: string;
  name: string;
  category: ReportCategoryKey;
  categoryLabel: string;
  description: string;
}

interface ReportTableRow {
  id: string;
  branch: string;
  patient: string;
  employee?: string;
  task: string;
  status: string;
  scheduleDate: string;
  visitDate: string;
}

const REPORT_CATALOG: StaticReportDef[] = [
  // Patient Reports
  { id: 'pat-60day', name: '60 Day Summary By Patient', category: 'patient', categoryLabel: 'Patient Reports', description: '60-day episode summary and care plan review by patient.' },
  { id: 'pat-alos', name: 'Average Length Of Stay', category: 'patient', categoryLabel: 'Patient Reports', description: 'Average length of stay across active and discharged patient episodes.' },
  { id: 'pat-cahps', name: 'CAHPS', category: 'patient', categoryLabel: 'Patient Reports', description: 'CAHPS patient experience and survey eligibility listing.' },
  { id: 'pat-covid', name: 'COVID-19 Vaccinations', category: 'patient', categoryLabel: 'Patient Reports', description: 'Patient COVID-19 vaccination and immunization tracking.' },
  { id: 'pat-discharged', name: 'Discharge Patients', category: 'patient', categoryLabel: 'Patient Reports', description: 'Discharged patients with episode and visit summary.' },
  { id: 'pat-emerg-contact', name: 'Emergency Contact Listing', category: 'patient', categoryLabel: 'Patient Reports', description: 'Primary emergency contacts and phone numbers by patient.' },
  { id: 'pat-emerg-prep', name: 'Emergency Preparedness', category: 'patient', categoryLabel: 'Patient Reports', description: 'Emergency preparedness triage levels and evacuation zones.' },
  { id: 'pat-exp-auth', name: 'Expiring Authorizations', category: 'patient', categoryLabel: 'Patient Reports', description: 'Patient payer authorizations approaching expiration.' },
  { id: 'pat-incident', name: 'Incident Surveillance', category: 'patient', categoryLabel: 'Patient Reports', description: 'Clinical safety and incident surveillance reports by patient.' },
  { id: 'pat-infection', name: 'Infection Surveillance', category: 'patient', categoryLabel: 'Patient Reports', description: 'Infection control surveillance reports by patient.' },
  { id: 'pat-address', name: 'Patient Address Listing', category: 'patient', categoryLabel: 'Patient Reports', description: 'Patient residential addresses, cities, states, and ZIP codes.' },
  { id: 'pat-birthday', name: 'Patient Birthday Listing', category: 'patient', categoryLabel: 'Patient Reports', description: 'Patient dates of birth and age directory.' },
  { id: 'pat-physician', name: 'Patient By Physician Listing', category: 'patient', categoryLabel: 'Patient Reports', description: 'Patients grouped and filtered by attending physician.' },
  { id: 'pat-case-mgr', name: 'Patient By Responsible Case Manager Listing', category: 'patient', categoryLabel: 'Patient Reports', description: 'Patients assigned to each responsible case manager.' },
  { id: 'pat-emp', name: 'Patient By Responsible Employee Listing', category: 'patient', categoryLabel: 'Patient Reports', description: 'Patients assigned to each responsible clinician/employee.' },

  // Schedule Reports
  { id: 'sch-auth-util', name: 'Authorization Utilization', category: 'schedule', categoryLabel: 'Schedule Reports', description: 'Authorized vs. scheduled/completed visit utilization.' },
  { id: 'sch-cm-tasks', name: 'Case Manager Task List', category: 'schedule', categoryLabel: 'Schedule Reports', description: 'Scheduled tasks and visits overseen by case managers.' },
  { id: 'sch-days-since', name: 'Days Since Last Visit', category: 'schedule', categoryLabel: 'Schedule Reports', description: 'Elapsed days since each patient’s most recent completed visit.' },
  { id: 'sch-emp-daily', name: 'Employee Daily Work Schedule', category: 'schedule', categoryLabel: 'Schedule Reports', description: 'Daily scheduled visits and tasks by employee.' },
  { id: 'sch-emp-monthly', name: 'Employee Monthly Work Schedule', category: 'schedule', categoryLabel: 'Schedule Reports', description: 'Monthly scheduled visits and tasks by employee.' },
  { id: 'sch-emp-weekly', name: 'Employee Weekly Schedule', category: 'schedule', categoryLabel: 'Schedule Reports', description: 'Weekly scheduled visits and tasks by employee.' },
  { id: 'sch-missing-auth', name: 'Missing Authorization', category: 'schedule', categoryLabel: 'Schedule Reports', description: 'Scheduled visits lacking an active payer authorization.' },
  { id: 'sch-past-recert', name: 'Past Due Recertifications', category: 'schedule', categoryLabel: 'Schedule Reports', description: 'Episodes with recertification assessments past due.' },
  { id: 'sch-past-visits', name: 'Past Due Visits', category: 'schedule', categoryLabel: 'Schedule Reports', description: 'Scheduled visits past due and not yet completed.' },
  { id: 'sch-past-disc', name: 'Past Due Visits By Discipline', category: 'schedule', categoryLabel: 'Schedule Reports', description: 'Past due visits broken down by clinical discipline.' },
  { id: 'sch-pat-monthly', name: 'Patient Monthly Schedule', category: 'schedule', categoryLabel: 'Schedule Reports', description: 'Monthly visit schedule by patient.' },
  { id: 'sch-pat-weekly', name: 'Patient Weekly Schedule', category: 'schedule', categoryLabel: 'Schedule Reports', description: 'Weekly visit schedule by patient.' },
  { id: 'sch-deviation', name: 'Schedule Deviation', category: 'schedule', categoryLabel: 'Schedule Reports', description: 'Visits where actual visit date deviated from scheduled date.' },
  { id: 'sch-unassigned', name: 'Unscheduled Visits', category: 'schedule', categoryLabel: 'Schedule Reports', description: 'Open or unassigned visits awaiting clinician assignment.' },

  // Employee Reports
  { id: 'emp-all-lic', name: 'All Employee Licenses/Records Listing', category: 'employee', categoryLabel: 'Employee Reports', description: 'Complete listing of employee licenses and credential records.' },
  { id: 'emp-birthday', name: 'Employee Birthday Listing', category: 'employee', categoryLabel: 'Employee Reports', description: 'Employee directory with birthdates and status.' },
  { id: 'emp-lic', name: 'Employee Licenses/Records Listing', category: 'employee', categoryLabel: 'Employee Reports', description: 'Active clinical licenses and credential records by employee.' },
  { id: 'emp-list', name: 'Employee List', category: 'employee', categoryLabel: 'Employee Reports', description: 'Directory of all agency employees and clinicians.' },
  { id: 'emp-perms', name: 'Employee Permissions', category: 'employee', categoryLabel: 'Employee Reports', description: 'Employee roles, titles, and access permissions.' },
  { id: 'emp-roster', name: 'Employee Roster', category: 'employee', categoryLabel: 'Employee Reports', description: 'Active clinical and administrative employee roster.' },
  { id: 'emp-tasks-range', name: 'Employee Tasks By Date Range', category: 'employee', categoryLabel: 'Employee Reports', description: 'Employee tasks filtered by date range.' },
  { id: 'emp-visits-range', name: 'Employee Visits By Date Range', category: 'employee', categoryLabel: 'Employee Reports', description: 'Employee visits filtered by date range.' },
  { id: 'emp-exp-lic', name: 'Expiring Licenses/Records', category: 'employee', categoryLabel: 'Employee Reports', description: 'Employee licenses and credentials approaching expiration.' },
];

const CATEGORY_TABS: Array<{ key: 'all' | ReportCategoryKey; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }> = [
  { key: 'all', label: 'All Reports', icon: FileText },
  { key: 'patient', label: 'Patient Reports', icon: Users },
  { key: 'schedule', label: 'Schedule Reports', icon: Calendar },
  { key: 'employee', label: 'Employee Reports', icon: UserCheck },
];

export const HomeHealthReportCenterView: React.FC<ReportCenterViewProps> = ({
  onBack,
  brandTitle = 'CareOrbit Home Health',
}) => {
  const { organization, patients: ctxPatients, clinicians: ctxClinicians } = useHealthcare();

  const [selectedCategory, setSelectedCategory] = useState<'all' | ReportCategoryKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeReport, setActiveReport] = useState<StaticReportDef | null>(null);

  // Filter state for Report Runner
  const [filterBranch, setFilterBranch] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterPatientId, setFilterPatientId] = useState('All');
  const [filterEmployeeId, setFilterEmployeeId] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Dynamic report data state
  const [reportRows, setReportRows] = useState<ReportTableRow[]>([]);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const agencyBranches = useAgencyBranches();
  const branches = useMemo(() => {
    const set = new Set<string>(agencyBranches);
    ctxPatients.forEach((p) => {
      if (p.branch) set.add(p.branch);
    });
    return Array.from(set).sort();
  }, [agencyBranches, ctxPatients]);

  const filteredCatalog = useMemo(() => {
    return REPORT_CATALOG.filter((r) => {
      if (selectedCategory !== 'all' && r.category !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          r.name.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.categoryLabel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [selectedCategory, searchQuery]);

  const openReport = (report: StaticReportDef) => {
    setActiveReport(report);
    setFilterBranch('All');
    setFilterStatus('All');
    setFilterPatientId('All');
    setFilterEmployeeId('All');
    setStartDate('');
    setEndDate('');
    setReportRows([]);
    setHasGenerated(false);
  };

  const handleGenerateReport = async () => {
    if (!activeReport) return;
    try {
      setIsGenerating(true);
      const [
        patientsRes,
        cliniciansRes,
        visitsRes,
        unassignedRes,
        incidentsRes,
        infectionsRes,
        episodesRes,
      ] = await Promise.allSettled([
        api.getPatients('home_health'),
        api.getClinicians(),
        api.getScheduleVisits(),
        api.getUnassignedVisits(),
        api.getIncidentLogs(),
        api.getInfectionLogs(),
        api.getEpisodes(),
      ]);

      const patients: any[] = patientsRes.status === 'fulfilled' && Array.isArray(patientsRes.value) ? patientsRes.value : ctxPatients;
      const clinicians: any[] = cliniciansRes.status === 'fulfilled' && Array.isArray(cliniciansRes.value) ? cliniciansRes.value : ctxClinicians;
      const visits: any[] = visitsRes.status === 'fulfilled' && Array.isArray(visitsRes.value) ? visitsRes.value : [];
      const unassigned: any[] = unassignedRes.status === 'fulfilled' && Array.isArray(unassignedRes.value) ? unassignedRes.value : [];
      const incidents: any[] = incidentsRes.status === 'fulfilled' && Array.isArray(incidentsRes.value) ? incidentsRes.value : [];
      const infections: any[] = infectionsRes.status === 'fulfilled' && Array.isArray(infectionsRes.value) ? infectionsRes.value : [];
      const episodes: any[] = episodesRes.status === 'fulfilled' && Array.isArray(episodesRes.value) ? episodesRes.value : [];

      const defaultBranch = organization?.name || 'Main Branch';
      let rows: ReportTableRow[] = [];

      if (activeReport.id === 'pat-incident') {
        rows = incidents.map((inc) => {
          const pat = patients.find((p) => String(p.id) === String(inc.patientId) || p.mrn === inc.mrn);
          return {
            id: String(inc.id),
            branch: pat?.branch || inc.branch || defaultBranch,
            patient: inc.patientName || (pat ? `${pat.lastName}, ${pat.firstName}` : 'Unknown Patient'),
            task: inc.incidentType || 'Incident Report',
            status: inc.status || 'Logged',
            scheduleDate: String(inc.incidentDate || '').slice(0, 10) || '—',
            visitDate: String(inc.incidentDate || '').slice(0, 10) || '—',
          };
        });
      } else if (activeReport.id === 'pat-infection') {
        rows = infections.map((inf) => {
          const pat = patients.find((p) => String(p.id) === String(inf.patientId) || p.mrn === inf.mrn);
          return {
            id: String(inf.id),
            branch: pat?.branch || defaultBranch,
            patient: inf.patientName || (pat ? `${pat.lastName}, ${pat.firstName}` : 'Unknown Patient'),
            task: inf.infectionType || inf.infectionSite || 'Infection Surveillance',
            status: inf.resolved ? 'Resolved' : 'Active',
            scheduleDate: String(inf.dateOfInfection || '').slice(0, 10) || '—',
            visitDate: String(inf.dateOfInfection || '').slice(0, 10) || '—',
          };
        });
      } else if (activeReport.id === 'pat-60day' || activeReport.id === 'sch-past-recert') {
        rows = episodes.map((ep) => {
          const pat = patients.find((p) => String(p.id) === String(ep.patientId));
          return {
            id: String(ep.id),
            branch: pat?.branch || defaultBranch,
            patient: ep.patientName || (pat ? `${pat.lastName}, ${pat.firstName}` : 'Unknown Patient'),
            task: `${activeReport.name} (${ep.episodeStartDate || ''} - ${ep.episodeEndDate || ''})`,
            status: ep.status || 'Active',
            scheduleDate: String(ep.episodeStartDate || '').slice(0, 10) || '—',
            visitDate: String(ep.episodeEndDate || '').slice(0, 10) || '—',
          };
        });
      } else if (activeReport.category === 'patient') {
        let targetPatients = patients;
        if (activeReport.id === 'pat-discharged') {
          targetPatients = patients.filter((p) => String(p.status || '').toLowerCase() === 'discharged');
        }
        rows = targetPatients.map((p) => {
          const addr =
            typeof p.address === 'string'
              ? p.address
              : p.address
              ? [p.address.street || p.address.addressLine1, p.address.city, p.address.state, p.address.zipCode].filter(Boolean).join(', ')
              : '—';
          const detailByReport: Record<string, string> = {
            'pat-address': `${addr}${p.phone ? ` | ${p.phone}` : ''}`,
            'pat-birthday': `DOB: ${String(p.dob || p.dateOfBirth || '—').slice(0, 10)}`,
            'pat-physician': `Physician: ${p.attendingPhysician || p.primaryPhysician || '—'}`,
            'pat-case-mgr': `Case Manager: ${p.caseManager || p.admissionDetails?.caseManager || '—'}`,
            'pat-emp': `Assigned To: ${p.assignedNurseName || p.assignedClinician || '—'}`,
            'pat-emerg-contact': `Emergency Contact: ${p.emergencyContactName || p.emergencyContact || '—'} ${p.emergencyContactPhone || p.phone || ''}`.trim(),
            'pat-emerg-prep': `Triage: ${p.triageLevel || p.admissionDetails?.triageLevel || '—'} | Zone: ${p.evacuationZone || p.admissionDetails?.evacZone || '—'}`,
          };
          return {
            id: String(p.id),
            branch: p.branch || defaultBranch,
            patient: `${p.lastName || ''}, ${p.firstName || ''}`.replace(/^,\s*/, '') || p.name || 'Patient',
            employee: p.assignedNurseName || p.caseManager || '',
            task: detailByReport[activeReport.id] || `${activeReport.name}${p.primaryDiagnosis ? ` — ${p.primaryDiagnosis}` : ''}`,
            status: p.status || 'Active',
            scheduleDate: String(p.episodeStart || p.startOfCareDate || p.startOfCare || '').slice(0, 10) || '—',
            visitDate: String(p.dischargeDate || p.admissionDate || '').slice(0, 10) || '—',
          };
        });
      } else if (activeReport.category === 'employee') {
        if (activeReport.id === 'emp-visits-range' || activeReport.id === 'emp-tasks-range') {
          rows = visits.map((v) => {
            const pat = patients.find((p) => String(p.id) === String(v.patientId));
            const empName = v.employeeName || v.clinicianName || 'Staff';
            return {
              id: String(v.id),
              branch: pat?.branch || defaultBranch,
              patient: v.patientName || (pat ? `${pat.lastName}, ${pat.firstName}` : '—'),
              employee: empName,
              task: `${v.visitType || 'Visit'} (${empName})`,
              status: v.status || 'Scheduled',
              scheduleDate: String(v.scheduledDate || '').slice(0, 10) || '—',
              visitDate: String(v.status || '').toLowerCase() === 'completed' ? String(v.scheduledDate || '').slice(0, 10) : '—',
            };
          });
        } else {
          rows = clinicians.map((c) => ({
            id: String(c.id),
            branch: c.branch || defaultBranch,
            patient: '—',
            employee: c.name || 'Employee',
            task: `${c.name || 'Employee'}${c.credentials ? ` (${c.credentials})` : ''} — ${c.title || activeReport.name}`,
            status: c.status || 'Active',
            scheduleDate: String(c.hireDate || c.createdAt || '').slice(0, 10) || '—',
            visitDate: String(c.licenseExpiration || '').slice(0, 10) || '—',
          }));
        }
      } else {
        // Schedule Reports
        const todayIso = new Date().toISOString().slice(0, 10);
        const sourceVisits =
          activeReport.id === 'sch-unassigned'
            ? unassigned.map((u) => ({
                id: u.id,
                patientId: u.patientId,
                patientName: u.patientName,
                employeeName: 'Unassigned',
                visitType: u.visitType || 'Unassigned Visit',
                status: 'Unassigned',
                scheduledDate: u.scheduledDate || u.targetDate,
              }))
            : visits.filter((v) => {
                const st = String(v.status || '').toLowerCase();
                const d = String(v.scheduledDate || '').slice(0, 10);
                if (activeReport.id === 'sch-past-visits' || activeReport.id === 'sch-past-disc') {
                  return st !== 'completed' && Boolean(d) && d < todayIso;
                }
                return true;
              });

        rows = sourceVisits.map((v) => {
          const pat = patients.find((p) => String(p.id) === String(v.patientId));
          return {
            id: String(v.id),
            branch: pat?.branch || defaultBranch,
            patient: v.patientName || (pat ? `${pat.lastName}, ${pat.firstName}` : 'Unknown Patient'),
            employee: v.employeeName || v.clinicianName || 'Unassigned',
            task: v.visitType || activeReport.name,
            status: v.status || 'Scheduled',
            scheduleDate: String(v.scheduledDate || '').slice(0, 10) || '—',
            visitDate: String(v.status || '').toLowerCase() === 'completed' ? String(v.scheduledDate || '').slice(0, 10) : '—',
          };
        });
      }

      // Apply user-selected filters
      const selectedPat = patients.find((p) => String(p.id) === filterPatientId);
      const selectedEmp = clinicians.find((c) => String(c.id) === filterEmployeeId);

      const filtered = rows.filter((row) => {
        if (filterBranch !== 'All' && row.branch.toLowerCase() !== filterBranch.toLowerCase()) return false;
        if (filterStatus !== 'All' && row.status.toLowerCase() !== filterStatus.toLowerCase()) return false;
        if (filterPatientId !== 'All' && selectedPat) {
          const patFull = `${selectedPat.lastName}, ${selectedPat.firstName}`.toLowerCase();
          const patAlt = `${selectedPat.firstName} ${selectedPat.lastName}`.toLowerCase();
          if (!row.patient.toLowerCase().includes(patFull) && !row.patient.toLowerCase().includes(patAlt)) {
            return false;
          }
        }
        if (filterEmployeeId !== 'All' && selectedEmp) {
          const empName = String(selectedEmp.name || '').toLowerCase();
          if (
            !String(row.employee || '').toLowerCase().includes(empName) &&
            !row.task.toLowerCase().includes(empName)
          ) {
            return false;
          }
        }
        const compareDate = row.scheduleDate !== '—' ? row.scheduleDate : row.visitDate;
        if ((startDate || endDate) && (!compareDate || compareDate === '—')) return false;
        if (startDate && compareDate < startDate) return false;
        if (endDate && compareDate > endDate) return false;
        return true;
      });

      setReportRows(filtered);
      setHasGenerated(true);
      showToast(`Generated ${activeReport.name} (${filtered.length} record${filtered.length === 1 ? '' : 's'})`);
    } catch (err) {
      console.error('Failed to generate report:', err);
      showToast('Failed to generate report from database.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportToExcel = () => {
    if (!activeReport) return;
    const headers = ['Branch', 'Patient', 'Task', 'Status', 'Schedule Date', 'Visit Date'];
    const csvLines = [
      headers.join(','),
      ...reportRows.map((r) =>
        [
          `"${(r.branch || '').replace(/"/g, '""')}"`,
          `"${(r.patient || '').replace(/"/g, '""')}"`,
          `"${(r.task || '').replace(/"/g, '""')}"`,
          `"${(r.status || '').replace(/"/g, '""')}"`,
          `"${(r.scheduleDate || '').replace(/"/g, '""')}"`,
          `"${(r.visitDate || '').replace(/"/g, '""')}"`,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeReport.name.replace(/[^a-z0-9]+/gi, '_')}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${reportRows.length} row(s) to Excel.`);
  };

  // Report Runner View
  if (activeReport) {
    return (
      <div className="flex h-full min-h-0 flex-col bg-pearl-100 font-sans text-slate-900 dark:bg-charcoal-900 dark:text-slate-100">
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-600 px-4 py-3 text-xs font-semibold text-white shadow-xl">
            <CheckCircle2 className="h-4 w-4" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Header */}
        <div className="flex min-h-[56px] shrink-0 items-center justify-between gap-3 border-b border-pearl-200/90 bg-white/80 px-4 py-2.5 backdrop-blur-xl dark:border-charcoal-700/80 dark:bg-charcoal-900/80 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveReport(null)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-pearl-200 bg-pearl-50 text-slate-600 shadow-2xs transition hover:border-rose-300 hover:text-rose-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-300 cursor-pointer"
              title="Back to Reports Center"
            >
              <ArrowLeft size={15} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                <span>{brandTitle}</span>
                <span className="text-slate-300 dark:text-charcoal-600">/</span>
                <span className="text-slate-500 dark:text-slate-400">{activeReport.categoryLabel}</span>
              </div>
              <h1 className="truncate text-sm font-black text-slate-950 dark:text-white">
                {activeReport.name}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportToExcel}
            disabled={reportRows.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 px-3.5 text-xs font-bold text-white shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <FileSpreadsheet size={14} />
            <span>Export To Excel</span>
          </button>
        </div>

        {/* Filters + Table */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          <div className="rounded-2xl border border-pearl-200 bg-white p-4 sm:p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
              <Filter size={14} className="text-rose-600" />
              <span>Report Filters</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {/* Branch Filter */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Branch</label>
                <select
                  value={filterBranch}
                  onChange={(e) => setFilterBranch(e.target.value)}
                  className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
                >
                  <option value="All">All Branches</option>
                  {branches.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>

              {/* Status Filter */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Status</label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
                >
                  <option value="All">All Statuses</option>
                  <option value="Active">Active</option>
                  <option value="Completed">Completed</option>
                  <option value="Scheduled">Scheduled</option>
                  <option value="Pending">Pending</option>
                  <option value="Missed">Missed</option>
                  <option value="Discharged">Discharged</option>
                  <option value="Unassigned">Unassigned</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>

              {/* Patient Filter (Patient & Schedule Reports) */}
              {(activeReport.category === 'patient' || activeReport.category === 'schedule') && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Patient</label>
                  <select
                    value={filterPatientId}
                    onChange={(e) => setFilterPatientId(e.target.value)}
                    className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
                  >
                    <option value="All">All Patients</option>
                    {ctxPatients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.lastName}, {p.firstName} (MRN: #{p.mrn})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Employee Filter (Employee & Schedule Reports) */}
              {(activeReport.category === 'employee' || activeReport.category === 'schedule') && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Employee</label>
                  <select
                    value={filterEmployeeId}
                    onChange={(e) => setFilterEmployeeId(e.target.value)}
                    className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
                  >
                    <option value="All">All Employees</option>
                    {ctxClinicians.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.credentials ? `(${c.credentials})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Date Range */}
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">End Date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleGenerateReport}
                disabled={isGenerating}
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-rose-600 px-5 text-xs font-bold text-white shadow-sm hover:bg-rose-700 transition disabled:opacity-50 cursor-pointer"
              >
                {isGenerating ? <RefreshCw size={14} className="animate-spin" /> : <Play size={14} />}
                <span>{isGenerating ? 'Generating...' : 'Generate Report'}</span>
              </button>
            </div>
          </div>

          {/* Report Table */}
          <div className="overflow-hidden rounded-2xl border border-pearl-200 bg-white shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs min-w-[720px]">
                <thead>
                  <tr className="border-b border-pearl-200 bg-pearl-100/70 text-[11px] font-black uppercase tracking-wider text-slate-600 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-300">
                    <th className="py-3 px-4">Branch</th>
                    <th className="py-3 px-4">Patient</th>
                    <th className="py-3 px-4">Task</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Schedule Date</th>
                    <th className="py-3 px-4">Visit Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pearl-100 dark:divide-charcoal-750">
                  {!hasGenerated ? (
                    <tr>
                      <td colSpan={6} className="py-16 text-center text-slate-400">
                        Select your filters above and click <strong>Generate Report</strong> to load live database records.
                      </td>
                    </tr>
                  ) : reportRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-16 text-center text-slate-400">
                        No records found matching the selected filters.
                      </td>
                    </tr>
                  ) : (
                    reportRows.map((row) => (
                      <tr key={row.id} className="hover:bg-pearl-50/70 dark:hover:bg-charcoal-800/60 transition-colors">
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-200">{row.branch}</td>
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{row.patient}</td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-200">{row.task}</td>
                        <td className="py-3 px-4">
                          <span className="inline-flex rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                            {row.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{row.scheduleDate}</td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{row.visitDate}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Reports Center Directory View
  return (
    <div className="flex h-full min-h-0 flex-col bg-pearl-100 font-sans text-slate-900 dark:bg-charcoal-900 dark:text-slate-100">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-600 px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex min-h-[56px] shrink-0 items-center justify-between gap-3 border-b border-pearl-200/90 bg-white/80 px-4 py-2.5 backdrop-blur-xl dark:border-charcoal-700/80 dark:bg-charcoal-900/80 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-pearl-200 bg-pearl-50 text-slate-600 shadow-2xs transition hover:border-rose-300 hover:text-rose-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-300 cursor-pointer"
              title="Return to Dashboard"
            >
              <ArrowLeft size={15} />
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              <span>{brandTitle}</span>
              <span className="text-slate-300 dark:text-charcoal-600">/</span>
              <span className="text-slate-500 dark:text-slate-400">Reports</span>
            </div>
            <h1 className="truncate text-sm font-black text-slate-950 dark:text-white">
              Reports Center
            </h1>
          </div>
        </div>

        <div className="relative w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search reports..."
            className="h-9 w-full rounded-xl border border-pearl-200 bg-white pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Category Tabs */}
      <div className="border-b border-pearl-200/80 bg-white/60 px-4 py-2.5 dark:border-charcoal-700/80 dark:bg-charcoal-900/60 sm:px-6 flex flex-wrap gap-2">
        {CATEGORY_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = selectedCategory === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSelectedCategory(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                active
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'border border-pearl-200 bg-white text-slate-700 hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200'
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Report Categories Grid */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
        {(['patient', 'schedule', 'employee'] as ReportCategoryKey[]).map((catKey) => {
          const items = filteredCatalog.filter((r) => r.category === catKey);
          if (items.length === 0) return null;
          const title =
            catKey === 'patient'
              ? 'Patient Reports'
              : catKey === 'schedule'
              ? 'Schedule Reports'
              : 'Employee Reports';

          return (
            <section key={catKey} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-white flex items-center gap-2">
                  <Activity size={15} className="text-rose-600" />
                  <span>{title}</span>
                  <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                    {items.length}
                  </span>
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {items.map((rep) => (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => openReport(rep)}
                    className="group flex items-center justify-between rounded-2xl border border-pearl-200/90 bg-white p-4 text-left shadow-2xs transition hover:border-rose-300 hover:shadow-md dark:border-charcoal-700 dark:bg-charcoal-850 cursor-pointer"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="text-xs font-black text-slate-900 group-hover:text-rose-700 dark:text-white dark:group-hover:text-rose-300 truncate">
                        {rep.name}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                        {rep.description}
                      </div>
                    </div>
                    <ChevronRight size={16} className="shrink-0 text-slate-400 group-hover:text-rose-600 transition" />
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
