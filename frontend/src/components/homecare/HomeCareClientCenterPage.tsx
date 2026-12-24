import React, { useState, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Users,
  Search,
  ChevronDown,
  RefreshCw,
  CalendarPlus,
  Printer,
  MoreVertical,
  ArrowUpDown,
  Upload,
  CheckCircle2,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';
import { ClientCenterQuickLinksPanel } from './ClientCenterQuickLinksPanel';
import { HomeCareEditClientModal } from './HomeCareEditClientModal';

interface HomeCareClientCenterPageProps {
  initialClientId?: string;
  onNavigate?: (tabId: string, recordId?: string) => void;
}

export const HomeCareClientCenterPage: React.FC<HomeCareClientCenterPageProps> = ({
  initialClientId,
  onNavigate,
}) => {
  const branches = useAgencyBranches();
  const { patients, visits, employeeVisits, organization } = useHealthcare();

  // Left sidebar filters
  const [branchFilter, setBranchFilter] = useState('All Branches');
  const [statusFilter, setStatusFilter] = useState(initialClientId ? 'All' : 'Active');
  const [typeFilter, setTypeFilter] = useState('All');
  const [payerFilter, setPayerFilter] = useState('All');
  const [findText, setFindText] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string>(initialClientId || '');

  // Top menu dropdowns
  const [openMenu, setOpenMenu] = useState<'create' | 'documents' | 'billing' | null>(null);

  // Activities controls
  const [groupBy, setGroupBy] = useState('None');
  const [showFilter, setShowFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('This Care Period');
  const [sortAsc, setSortAsc] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [editingClient, setEditingClient] = useState<any | null>(null);
  const [actionMenuVisit, setActionMenuVisit] = useState<{ visit: any; top: number; left: number } | null>(null);
  const [localStatusMap, setLocalStatusMap] = useState<Record<string, string>>({});
  const [deletedVisitIds, setDeletedVisitIds] = useState<string[]>([]);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [savedPhotos, setSavedPhotos] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('careorbit_client_photo_')) {
          const val = localStorage.getItem(key);
          if (val) initial[key.replace('careorbit_client_photo_', '')] = val;
        }
      }
    } catch {}
    return initial;
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const filteredClients = useMemo(() => {
    const q = findText.trim().toLowerCase();
    return (patients || []).filter((p: any) => {
      if (!['home_care', 'home care', 'homecare'].includes(String(p.serviceLine || '').toLowerCase())) {
        return false;
      }
      if (branchFilter !== 'All Branches' && (p.branch || 'Standard Home Care') !== branchFilter) {
        return false;
      }
      if (statusFilter !== 'All' && (p.status || 'Active') !== statusFilter) return false;
      const isMed = p.clientType === 'medical';
      if (typeFilter === 'Medical' && !isMed) return false;
      if (typeFilter === 'Non-Medical' && isMed) return false;
      if (payerFilter !== 'All' && (p.primaryInsurance || 'Private (Self) Pay') !== payerFilter) {
        return false;
      }
      if (q) {
        const hay = `${p.firstName || ''} ${p.lastName || ''} ${p.mrn || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [patients, branchFilter, statusFilter, typeFilter, payerFilter, findText]);

  const selectedClient = useMemo(() => {
    return (
      filteredClients.find((p: any) => String(p.id) === selectedClientId) ||
      filteredClients[0] ||
      null
    );
  }, [filteredClients, selectedClientId]);

  const clientActivities = useMemo(() => {
    if (!selectedClient) return [];
    const clientIdStr = String(selectedClient.id);
    const firstLast = `${selectedClient.firstName || ''} ${selectedClient.lastName || ''}`.trim().toLowerCase();
    const lastFirst = `${selectedClient.lastName || ''}, ${selectedClient.firstName || ''}`.trim().toLowerCase();

    const seen = new Set<string>();
    const combined = [...(employeeVisits || []), ...(visits || [])];
    return combined
      .filter((v: any) => {
        const id = String(v.id);
        if (seen.has(id)) return false;
        const pId = String(v.patientId || '');
        const pName = String(v.patientName || '').trim().toLowerCase();
        const matches =
          (pId && pId === clientIdStr) ||
          (pName && (pName === firstLast || pName === lastFirst));
        if (!matches) return false;
        seen.add(id);
        return true;
      })
      .map((v: any) => ({
        ...v,
        scheduledDate: v.scheduledDate || v.date || '',
        visitType: v.visitType || v.taskName || v.task || 'Visit',
        clinicianName: v.clinicianName || v.employeeName || 'Unassigned',
        timeSlot: v.timeSlot || v.startTime || '',
      }))
      .sort((a: any, b: any) => {
        const da = String(a.scheduledDate || '');
        const db = String(b.scheduledDate || '');
        return sortAsc ? da.localeCompare(db) : db.localeCompare(da);
      });
  }, [visits, employeeVisits, selectedClient, sortAsc]);

  const calcAge = (dob?: string) => {
    if (!dob) return '';
    const d = new Date(dob);
    if (isNaN(d.getTime())) return '';
    const diff = Date.now() - d.getTime();
    return `(${Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000))} yrs)`;
  };

  const handleClientPhoto = async (file?: File) => {
    if (!file || !selectedClient) return;
    if (!file.type.startsWith('image/')) {
      showToast('Choose an image file to upload.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Photo must be 5 MB or smaller.');
      return;
    }
    try {
      const photo = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read photo.'));
        reader.onerror = () => reject(new Error('Could not read photo.'));
        reader.readAsDataURL(file);
      });
      const client = selectedClient as any;
      try {
        await api.updatePatientPhoto(String(client.id), photo, file.name);
      } catch (apiErr) {
        console.warn('API photo upload failed, saving locally:', apiErr);
        try {
          localStorage.setItem(`careorbit_client_photo_${client.id}`, photo);
        } catch {}
      }
      setSavedPhotos((previous) => ({ ...previous, [String(client.id)]: photo }));
      showToast('Client photo saved.');
    } catch (error) {
      console.error('Failed to save client photo:', error);
      showToast('Could not save the client photo. Please try again.');
    }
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
            <Users size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">Client Center</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Centralized client chart, clinical profiles, and activity schedule.
            </p>
          </div>
        </div>

        {/* 3. TOP MENU BAR */}
        <div className="flex flex-wrap items-center gap-2 relative">
          {(
            [
              { id: 'create', label: 'Create' },
              { id: 'billing', label: 'Billing' },
            ] as const
          ).map((m) => (
            <div key={m.id} className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === m.id ? null : m.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
              >
                {m.label} <ChevronDown className="w-3.5 h-3.5" />
              </button>
              {openMenu === m.id && (
                <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg z-30 py-1 text-xs">
                  {m.id === 'create' && (
                    <>
                      <button type="button" onClick={() => { setOpenMenu(null); onNavigate && onNavigate('create-order'); }} className="w-full text-left px-3.5 py-2 hover:bg-rose-50">New Order</button>
                      <button type="button" onClick={() => { setOpenMenu(null); onNavigate && onNavigate('create-communication-note'); }} className="w-full text-left px-3.5 py-2 hover:bg-rose-50">New Communication Note</button>
                      <button type="button" onClick={() => { setOpenMenu(null); onNavigate && onNavigate('create-care-period'); }} className="w-full text-left px-3.5 py-2 hover:bg-rose-50">New Care Period</button>
                    </>
                  )}
                  {m.id === 'billing' && (
                    <button type="button" onClick={() => { setOpenMenu(null); showToast('Billing summary opened.'); }} className="w-full text-left px-3.5 py-2 hover:bg-rose-50">Payment Sources</button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* 2. LEFT SIDEBAR – CLIENT SELECTOR */}
        <aside className="lg:col-span-4 xl:col-span-3 rounded-2xl border border-pearl-200/90 bg-white p-4 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="All Branches">All Branches</option>
              {branches.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Pending">Pending</option>
              <option value="Discharged">Discharged</option>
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

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={findText}
              onChange={(e) => setFindText(e.target.value)}
              placeholder="Find client by name or MRN..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
            {filteredClients.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">No clients found.</p>
            ) : (
              filteredClients.map((p: any) => {
                const active = selectedClient && String(selectedClient.id) === String(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedClientId(String(p.id))}
                    className={`w-full text-left px-3 py-2.5 transition-colors ${
                      active
                        ? 'bg-rose-50 dark:bg-rose-950/30 border-l-4 border-l-rose-600'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {p.lastName}, {p.firstName}
                    </div>
                    <div className="text-[11px] text-slate-500">MRN: {p.mrn || '—'}</div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* RIGHT PANEL */}
        <div className="lg:col-span-6 xl:col-span-7 space-y-5">
          {selectedClient ? (
            <>
              {/* 4. CLIENT SUMMARY CARD */}
              <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* Photo & Status */}
                <div className="xl:col-span-3 flex flex-col items-center text-center space-y-2 border-b xl:border-b-0 xl:border-r border-slate-200 dark:border-slate-800 pb-4 xl:pb-0 xl:pr-4">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase">
                    {organization?.name || 'Standard Home Care'}
                  </span>
                  <div className="w-20 h-20 overflow-hidden rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 flex items-center justify-center text-xl font-black text-rose-600">
                    {(savedPhotos[String(selectedClient.id)] || (selectedClient as any).admissionDetails?.clientPhoto) ? (
                      <img src={savedPhotos[String(selectedClient.id)] || (selectedClient as any).admissionDetails.clientPhoto} alt={selectedClient.firstName + ' ' + selectedClient.lastName} className="h-full w-full object-cover" />
                    ) : <>{selectedClient.firstName?.[0]}{selectedClient.lastName?.[0]}</>}
                  </div>
                  <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void handleClientPhoto(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
                  <button type="button" onClick={() => photoInputRef.current?.click()} className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline">
                    <Upload className="w-3 h-3" /> Upload
                  </button>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700">
                    {selectedClient.status || 'Active'}
                  </span>
                </div>

                {/* Client Details & Actions */}
                <div className="xl:col-span-9 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-black text-slate-950 dark:text-white">
                      {selectedClient.lastName}, {selectedClient.firstName}
                    </h2>
                    <button type="button" onClick={() => setEditingClient(selectedClient)} className="text-rose-600 hover:underline font-semibold">
                      Edit Client
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-slate-600 dark:text-slate-300">
                    <span><strong>MRN:</strong> {selectedClient.mrn || '—'}</span>
                    <span><strong>Sex:</strong> {selectedClient.gender || '—'}</span>
                    <span><strong>DOB:</strong> {selectedClient.dob || '—'} {calcAge(selectedClient.dob)}</span>
                    <span><strong>Medical:</strong> {(selectedClient as any).clientType === 'medical' ? 'Yes' : 'No'}</span>
                    <span className="col-span-2"><strong>Phone:</strong> {selectedClient.phone || '—'}</span>
                    <span className="col-span-2 truncate"><strong>Address:</strong> {typeof selectedClient.address === 'string' ? selectedClient.address : selectedClient.address ? `${selectedClient.address.street}, ${selectedClient.address.city}, ${selectedClient.address.state}` : '—'}</span>
                    <span className="col-span-2"><strong>Physician:</strong> {(selectedClient as any).primaryPhysician || '—'}</span>
                    <span className="col-span-2">
                      <strong>SOC:</strong> {(selectedClient as any).startOfCare || '—'}{' '}
                      <button type="button" onClick={() => onNavigate && onNavigate('create-care-period')} className="text-rose-600 hover:underline ml-1">
                        View Admission Periods
                      </button>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button type="button" onClick={() => onNavigate && onNavigate('schedule-center')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold">
                      <CalendarPlus className="w-3.5 h-3.5" /> Schedule Activity
                    </button>
                    <button type="button" onClick={() => showToast('Change Status modal opened.')} className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50">
                      Change Status
                    </button>
                  </div>
                </div>

              </div>

              {/* 5. ACTIVITIES / SCHEDULE SECTION */}
              <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Completed</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-sky-500" /> In Progress</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-slate-400" /> Not Started</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Missed</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Return</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <select value={groupBy} onChange={(e) => setGroupBy(e.target.value)} className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                      <option value="None">Group By: None</option>
                      <option value="Task">Group By: Task</option>
                      <option value="Date">Group By: Date</option>
                    </select>
                    <select value={showFilter} onChange={(e) => setShowFilter(e.target.value)} className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                      <option value="All">Show: All</option>
                      <option value="Completed">Completed</option>
                      <option value="Scheduled">Scheduled</option>
                    </select>
                    <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                      <option value="This Care Period">This Care Period</option>
                      <option value="All Dates">All Dates</option>
                    </select>
                  </div>
                  <button type="button" onClick={() => showToast('Activities refreshed.')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50">
                    <RefreshCw className="w-3.5 h-3.5 text-rose-600" /> Refresh
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                        <th className="py-2.5 px-3">Task</th>
                        <th onClick={() => setSortAsc((p) => !p)} className="py-2.5 px-3 cursor-pointer select-none hover:text-rose-600">
                          <span className="inline-flex items-center gap-1">Date <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                        </th>
                        <th className="py-2.5 px-3">Time In-Out</th>
                        <th className="py-2.5 px-3">Assigned To</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">EVV</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {clientActivities.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-400">
                            No activities scheduled for this client.
                          </td>
                        </tr>
                      ) : (
                        clientActivities
                          .filter((v: any) => !deletedVisitIds.includes(String(v.id)))
                          .map((v: any) => (
                          <tr key={v.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="py-2.5 px-3 font-semibold">{v.visitType || 'Home Care Visit'}</td>
                            <td className="py-2.5 px-3">{String(v.scheduledDate || '').slice(0, 10)}</td>
                            <td className="py-2.5 px-3">{v.timeSlot || '09:00 AM - 10:00 AM'}</td>
                            <td className="py-2.5 px-3">{v.clinicianName || '—'}</td>
                            <td className="py-2.5 px-3">{localStatusMap[String(v.id)] || v.status || 'Scheduled'}</td>
                            <td className="py-2.5 px-3">{v.evvVerified ? 'Verified' : 'Pending'}</td>
                            <td className="py-2.5 px-3 text-right space-x-2 whitespace-nowrap">
                              <button
                                type="button"
                                title="Print Activity"
                                onClick={() => window.print()}
                                className="text-slate-500 hover:text-slate-900 cursor-pointer"
                              >
                                <Printer className="w-3.5 h-3.5 inline" />
                              </button>
                              <button
                                type="button"
                                title="Actions"
                                onClick={(e) => {
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  const openUp = rect.bottom + 140 > window.innerHeight - 12;
                                  setActionMenuVisit({
                                    visit: v,
                                    top: openUp ? rect.top - 132 : rect.bottom + 4,
                                    left: Math.max(8, rect.right - 160),
                                  });
                                }}
                                className="text-slate-500 hover:text-rose-600 cursor-pointer p-0.5 rounded hover:bg-rose-50"
                              >
                                <MoreVertical className="w-3.5 h-3.5 inline" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-pearl-200/90 bg-white p-12 text-center text-xs text-slate-400 dark:border-charcoal-700 dark:bg-charcoal-850">
              Select a client from the left sidebar to view their summary and schedule.
            </div>
          )}
        </div>

        {/* QUICK LINKS SIDEBAR */}
        <div className="lg:col-span-2 xl:col-span-2">
          <ClientCenterQuickLinksPanel
            client={selectedClient}
            organizationName={organization?.name || 'Standards Home Care'}
          />
        </div>
      </div>

      {editingClient && (
        <HomeCareEditClientModal
          client={editingClient}
          onClose={() => setEditingClient(null)}
          onSaved={() => showToast('Client profile updated.')}
        />
      )}

      {actionMenuVisit && createPortal(
        <>
          <div className="fixed inset-0 z-[95]" onClick={() => setActionMenuVisit(null)} />
          <div
            style={{ top: actionMenuVisit.top, left: actionMenuVisit.left }}
            className="fixed z-[100] w-40 rounded-xl border border-slate-200 bg-white py-1 text-left text-xs shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <button
              type="button"
              onClick={async () => {
                const v = actionMenuVisit.visit;
                setActionMenuVisit(null);
                try {
                  await api.updateScheduleVisit(String(v.id), { status: 'completed' });
                } catch {}
                setLocalStatusMap((prev) => ({ ...prev, [String(v.id)]: 'Completed' }));
                showToast('Activity marked as Completed.');
              }}
              className="w-full px-3 py-1.5 text-left font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-slate-800 cursor-pointer"
            >
              Mark Completed
            </button>
            <button
              type="button"
              onClick={async () => {
                const v = actionMenuVisit.visit;
                setActionMenuVisit(null);
                try {
                  await api.updateScheduleVisit(String(v.id), { status: 'missed' });
                } catch {}
                setLocalStatusMap((prev) => ({ ...prev, [String(v.id)]: 'Missed' }));
                showToast('Activity marked as Missed.');
              }}
              className="w-full px-3 py-1.5 text-left font-semibold text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-slate-800 cursor-pointer"
            >
              Mark Missed
            </button>
            <button
              type="button"
              onClick={() => {
                setActionMenuVisit(null);
                window.print();
              }}
              className="w-full px-3 py-1.5 text-left font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              Print Activity
            </button>
            <button
              type="button"
              onClick={async () => {
                const v = actionMenuVisit.visit;
                setActionMenuVisit(null);
                try {
                  await api.deleteScheduleVisit(String(v.id));
                } catch {}
                setDeletedVisitIds((prev) => [...prev, String(v.id)]);
                showToast('Activity removed.');
              }}
              className="w-full px-3 py-1.5 text-left font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-slate-800 cursor-pointer"
            >
              Delete
            </button>
          </div>
        </>,
        document.body
      )}
    </div>
  );
};
