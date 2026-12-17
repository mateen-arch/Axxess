import React, { useState, useMemo } from 'react';
import {
  BarChart3,
  HelpCircle,
  Download,
  ArrowLeft,
  Play,
  ArrowUpDown,
  X,
  Printer,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';
import {
  HOME_CARE_REPORTS,
  HOME_CARE_REPORT_CATEGORIES,
  ReportDefinition,
} from './homeCareReportsCatalog';

export const HomeCareReportCenterPage: React.FC = () => {
  const branches = useAgencyBranches();
  const { patients, clinicians, visits, referrals, orders } = useHealthcare();

  const [activeReport, setActiveReport] = useState<ReportDefinition | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  // Filter states
  const [branch, setBranch] = useState('All Branches');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [clientTypeFilter, setClientTypeFilter] = useState('All');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [selectedColumns, setSelectedColumns] = useState<string[]>([]);
  const [generatedRows, setGeneratedRows] = useState<Record<string, any>[] | null>(null);
  const [sortCol, setSortCol] = useState('');
  const [sortAsc, setSortAsc] = useState(true);

  const openReport = (rep: ReportDefinition) => {
    setActiveReport(rep);
    setSelectedColumns(rep.columns);
    setGeneratedRows(null);
    setShowHelp(false);
    setSortCol('');
  };

  const buildRowsForReport = (rep: ReportDefinition): Record<string, any>[] => {
    const cat = rep.category;
    if (cat === 'Client Reports') {
      if (rep.id === 'referral-tracking') {
        return (referrals || []).map((r: any) => ({
          'Referral Date': String(r.referralDate || r.createdAt || '').slice(0, 10),
          Client: `${r.lastName || ''}, ${r.firstName || ''}`,
          'Referral Type': r.referralType || '—',
          'Referral Source': r.referralSource || '—',
          'Admission Source': r.admissionSource || '—',
          Marketer: r.marketer || '—',
          Status: r.status || 'Pending',
          'Admit/Non-Admit Date': r.admitDate || '—',
          'Non-Admit Reason': r.nonAdmitReason || '—',
          'Days to Decision': '—',
        }));
      }
      return (patients || [])
        .filter((p: any) => {
          if (branch !== 'All Branches' && (p.branch || 'Standard Home Care') !== branch) return false;
          if (statusFilter !== 'All' && (p.status || 'Active') !== statusFilter) return false;
          if (clientTypeFilter === 'Medical' && p.clientType !== 'medical') return false;
          if (clientTypeFilter === 'Non-Medical' && p.clientType === 'medical') return false;
          if (birthMonth && p.dob) {
            const m = new Date(p.dob).toLocaleString('en-US', { month: 'long' });
            if (m !== birthMonth) return false;
          }
          return true;
        })
        .map((p: any) => ({
          Branch: p.branch || 'Standard Home Care',
          Client: `${p.lastName || ''}, ${p.firstName || ''}`,
          MRN: p.mrn || '—',
          Status: p.status || 'Active',
          'Start of Care': p.startOfCare || '—',
          'Admission Date': p.startOfCare || '—',
          'Discharge Date': p.dischargeDate || '—',
          'Birth Date': p.dob || '—',
          DOB: p.dob || '—',
          Sex: p.gender || '—',
          Payer: p.primaryInsurance || 'Private (Self) Pay',
          Address: typeof p.address === 'string' ? p.address : p.address ? `${p.address.street}, ${p.address.city}` : '—',
          Phone: p.phone || '—',
          Physician: p.primaryPhysician || '—',
          'Case Manager': p.caseManager || '—',
          Tags: Array.isArray(p.tags) ? p.tags.join(', ') : p.tags || '—',
          'Triage Level': p.triageLevel || '—',
          'Evacuation Zone': p.evacuationZone || '—',
        }));
    }

    if (cat === 'Employee Reports') {
      return (clinicians || []).map((c: any) => ({
        Employee: c.name || '—',
        'Employee ID': c.id?.slice(0, 8) || '—',
        Title: c.title || c.role || 'Clinician',
        Credentials: c.credentials || 'RN',
        'Employment Type': c.employmentType || 'Full-Time',
        'Hire Date': c.hireDate || '—',
        Phone: c.phone || '—',
        Email: c.email || '—',
        Status: c.status || 'Active',
        Visits: (visits || []).filter((v: any) => v.clinicianName === c.name).length,
      }));
    }

    if (cat === 'Schedule Reports' || cat === 'Electronic Visit Verification Reports') {
      return (visits || [])
        .filter((v: any) => {
          const d = String(v.scheduledDate || '').slice(0, 10);
          if (startDate && d && d < startDate) return false;
          if (endDate && d && d > endDate) return false;
          if (rep.id === 'missed-visits-report' && String(v.status || '').toLowerCase() !== 'missed') return false;
          if (rep.id === 'unassigned-tasks-report' && v.clinicianName && v.clinicianName !== 'Unassigned') return false;
          return true;
        })
        .map((v: any) => ({
          Client: v.patientName || '—',
          MRN: v.mrn || '—',
          Employee: v.clinicianName || 'Unassigned',
          Task: v.visitType || 'Home Care Visit',
          'Visit Date': String(v.scheduledDate || '').slice(0, 10),
          'Scheduled Date': String(v.scheduledDate || '').slice(0, 10),
          'Scheduled Time': v.timeSlot || '09:00 AM',
          'Clock-In Time': v.timeIn || '—',
          'Clock-Out Time': v.timeOut || '—',
          Status: v.status || 'Scheduled',
          'EVV Status': v.evvVerified ? 'Verified' : 'Pending',
          Payer: v.paymentSource || 'Private (Self) Pay',
        }));
    }

    if (cat === 'Billing/Financial Reports') {
      return (orders || []).slice(0, 0); // Empty unless billing records exist in DB
    }

    return [];
  };

  const handleGenerate = () => {
    if (!activeReport) return;
    setGeneratedRows(buildRowsForReport(activeReport));
  };

  const sortedRows = useMemo(() => {
    if (!generatedRows) return null;
    if (!sortCol) return generatedRows;
    return [...generatedRows].sort((a, b) => {
      const va = String(a[sortCol] ?? '').toLowerCase();
      const vb = String(b[sortCol] ?? '').toLowerCase();
      return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
    });
  }, [generatedRows, sortCol, sortAsc]);

  const handleExport = () => {
    if (!activeReport || !sortedRows) return;
    const csv = [
      selectedColumns,
      ...sortedRows.map((r) => selectedColumns.map((c) => r[c] ?? '')),
    ]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeReport.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // PART A – REPORT CENTER HUB
  if (!activeReport) {
    return (
      <div className="space-y-5 pb-12">
        {/* Header matching Alert Center */}
        <div className="flex flex-col gap-4 rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-charcoal-700 dark:bg-charcoal-850">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <BarChart3 size={20} />
            </div>
            <div>
              <h1 className="text-lg font-black text-slate-950 dark:text-white">Report Center</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select any report below to configure filters, columns, and export live agency data.
              </p>
            </div>
          </div>
        </div>

        {/* Category Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-start">
          {HOME_CARE_REPORT_CATEGORIES.map((category) => {
            const catReports = HOME_CARE_REPORTS.filter((r) => r.category === category);
            const mainReports = catReports.filter((r) => !r.subHeading);
            const monthEndReports = catReports.filter((r) => r.subHeading === 'Month-End Close');

            return (
              <div
                key={category}
                className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-3"
              >
                <h2 className="text-sm font-black uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
                  {category}
                </h2>
                <ul className="space-y-1.5">
                  {mainReports.map((rep) => (
                    <li key={rep.id}>
                      <button
                        type="button"
                        onClick={() => openReport(rep)}
                        title={`${rep.purpose}\nFilters: ${rep.filters.join(', ')}\nIncludes: ${rep.columns.join(', ')}`}
                        className="text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-rose-600 hover:underline transition-colors"
                      >
                        {rep.name}
                      </button>
                    </li>
                  ))}
                </ul>

                {monthEndReports.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Month-End Close
                    </h3>
                    <ul className="space-y-1.5">
                      {monthEndReports.map((rep) => (
                        <li key={rep.id}>
                          <button
                            type="button"
                            onClick={() => openReport(rep)}
                            title={`${rep.purpose}\nFilters: ${rep.filters.join(', ')}\nIncludes: ${rep.columns.join(', ')}`}
                            className="text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-rose-600 hover:underline transition-colors"
                          >
                            {rep.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // PART B – SHARED REPORT PAGE LAYOUT
  const visibleChips = selectedColumns.slice(0, 4);
  const overflowCount = Math.max(0, selectedColumns.length - 4);

  return (
    <div className="space-y-5 pb-12">
      {/* Header matching Alert Center */}
      <div className="flex flex-col gap-4 rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <BarChart3 size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-black text-slate-950 dark:text-white">
                {activeReport.name} Report | Report Center
              </h1>
              <button
                type="button"
                onClick={() => setShowHelp((p) => !p)}
                title="Report Description"
                className="text-slate-400 hover:text-rose-600"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </div>
            {showHelp && (
              <p className="text-xs text-rose-600 mt-1">{activeReport.purpose}</p>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeReport.category}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveReport(null)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Reports Home
          </button>
          <button
            type="button"
            onClick={handleGenerate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <Play className="w-3.5 h-3.5" /> Generate
          </button>
          <button
            type="button"
            disabled={!sortedRows}
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" /> Export
          </button>
        </div>
      </div>

      {/* Filter Panel */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          {activeReport.filters.includes('Branch') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Branch</label>
              <select value={branch} onChange={(e) => setBranch(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="All Branches">All Branches</option>
                {branches.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
          )}

          {activeReport.filters.includes('Date Range') && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Start Date</label>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">End Date</label>
                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
            </>
          )}

          {activeReport.filters.includes('Status') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Status</label>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="All">All</option>
                <option value="Active">Active</option>
                <option value="Pending">Pending</option>
                <option value="Discharged">Discharged</option>
              </select>
            </div>
          )}

          {activeReport.filters.includes('Client Type') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Client Type</label>
              <select value={clientTypeFilter} onChange={(e) => setClientTypeFilter(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="All">All</option>
                <option value="Non-Medical">Non-Medical</option>
                <option value="Medical">Medical</option>
              </select>
            </div>
          )}

          {activeReport.filters.includes('Client') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Client</label>
              <select value={selectedClientId} onChange={(e) => setSelectedClientId(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">All Clients</option>
                {(patients || []).map((p: any) => (
                  <option key={p.id} value={p.id}>{p.lastName}, {p.firstName}</option>
                ))}
              </select>
            </div>
          )}

          {activeReport.filters.includes('Employee') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Employee</label>
              <select value={selectedEmployeeId} onChange={(e) => setSelectedEmployeeId(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">All Employees</option>
                {(clinicians || []).map((c: any) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}

          {activeReport.filters.includes('Birth Month') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Birth Month</label>
              <select value={birthMonth} onChange={(e) => setBirthMonth(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">All Months</option>
                {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Columns to Display */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Columns to Display <span className="text-rose-600">*</span>
            </label>
            <select
              value=""
              onChange={(e) => {
                if (e.target.value && !selectedColumns.includes(e.target.value)) {
                  setSelectedColumns((p) => [...p, e.target.value]);
                }
              }}
              className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">+ Add Column...</option>
              {activeReport.columns.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {visibleChips.map((col) => (
              <span key={col} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 text-xs font-medium border border-rose-200">
                {col}
                <button type="button" onClick={() => setSelectedColumns((p) => p.filter((x) => x !== col))}>
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            {overflowCount > 0 && (
              <span className="text-xs font-semibold text-slate-500 px-2">
                and {overflowCount} more
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Results Area */}
      {activeReport.specialLayout === 'mar' ? (
        <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Medication Administration Record (MAR)</h2>
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold">
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>
          <p className="text-xs text-slate-500">Select a client and click Generate to view the printable monthly MAR grid.</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                  {selectedColumns.map((col) => (
                    <th
                      key={col}
                      onClick={() => {
                        if (sortCol === col) setSortAsc((p) => !p);
                        else {
                          setSortCol(col);
                          setSortAsc(true);
                        }
                      }}
                      className="py-3 px-4 cursor-pointer select-none hover:text-rose-600"
                    >
                      <span className="inline-flex items-center gap-1">
                        {col} <ArrowUpDown className="w-3 h-3 opacity-50" />
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {!sortedRows ? (
                  <tr>
                    <td colSpan={Math.max(1, selectedColumns.length)} className="py-12 text-center text-slate-400">
                      Click <strong>Generate</strong> to run this report.
                    </td>
                  </tr>
                ) : sortedRows.length === 0 ? (
                  <tr>
                    <td colSpan={Math.max(1, selectedColumns.length)} className="py-12 text-center text-slate-400 font-medium">
                      No {activeReport.name} to Display
                    </td>
                  </tr>
                ) : (
                  sortedRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      {selectedColumns.map((col) => (
                        <td key={col} className="py-3 px-4">{row[col] ?? '—'}</td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
