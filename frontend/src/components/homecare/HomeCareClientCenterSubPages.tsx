import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Minimize2,
  Maximize2,
  Printer,
  Download,
  RefreshCw,
  Plus,
  Search,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
  FileText,
  Pill,
  ShieldAlert,
  Syringe,
  AlertCircle,
  MessageSquare,
  ClipboardList,
  Activity,
  Trash2,
  MapPin,
  Building2,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';

export type QuickLinkId =
  | 'client-profile'
  | 'medication-profile'
  | 'infectious-disease-profile'
  | 'immunization-profile'
  | 'allergy-profile'
  | 'communication-notes'
  | 'orders-care-plans'
  | 'vital-sign-charts'
  | 'deleted-tasks'
  | 'visit-tracking'
  | 'hospitalization-log'
  | 'infection-logs';

interface SubPageModalProps {
  activeLink: QuickLinkId;
  client: any;
  onClose: () => void;
  onNavigate?: (tabId: string) => void;
}

const safeText = (val: any, fallback = '—'): string => {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val === 'string' || typeof val === 'number') return String(val);
  if (typeof val === 'object') {
    const parts = [val.street || val.addressLine1, val.city, val.state, val.zip || val.postalCode].filter(Boolean);
    if (parts.length > 0) return parts.join(', ');
    if (val.name) return String(val.name);
    return fallback;
  }
  return String(val);
};

const SubWindow: React.FC<{
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, onClose, children }) => {
  const [minimized, setMinimized] = useState(false);
  const [maximized, setMaximized] = useState(false);

  return createPortal((
    <div className="homecare-subwindow fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
      <div
        className={`homecare-subwindow-panel bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden transition-all ${
          maximized ? 'w-full h-full' : 'w-full max-w-6xl max-h-[90vh]'
        }`}
      >
        <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white shrink-0">
          <span className="text-xs sm:text-sm font-bold truncate">{title}</span>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setMinimized((p) => !p)} className="p-1.5 rounded-lg hover:bg-white/10">
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => { setMinimized(false); setMaximized((p) => !p); }} className="p-1.5 rounded-lg hover:bg-white/10">
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-rose-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        {!minimized && <div className="homecare-subwindow-body flex-1 overflow-y-auto p-5 space-y-4">{children}</div>}
      </div>
    </div>
  ), document.body);
};

export const HomeCareClientCenterSubPages: React.FC<SubPageModalProps> = ({
  activeLink,
  client,
  onClose,
  onNavigate,
}) => {
  const { organization, orders, incidentLogs, infectionLogs, visits } = useHealthcare();
  const clientName = `${client?.lastName || ''}, ${client?.firstName || ''}`.trim() || 'Client';
  const agencyName = organization?.name || 'Standards Home Care';

  // B1 Client Profile state
  const [zoom, setZoom] = useState(100);
  const [pageNum, setPageNum] = useState(1);

  // B2 Medication Profile state
  const [medFilter, setMedFilter] = useState<'Active' | 'Discontinued'>('Active');

  // B3 Infectious Disease state
  const [idSearch, setIdSearch] = useState('');

  // B5 Allergy state
  const [allergyFilter, setAllergyFilter] = useState<'Active' | 'Inactive'>('Active');

  // B6 Comm notes state
  const [commSearch, setCommSearch] = useState('');

  // B7 Orders state
  const [ordersTimeFrame, setOrdersTimeFrame] = useState<'Date Range' | 'Care Period'>('Date Range');
  const [ordersPageSize, setOrdersPageSize] = useState(10);

  // B8 Vital Signs state
  const [vitalView, setVitalView] = useState<'Charts' | 'Log'>('Charts');

  // B9 Deleted Tasks state
  const [deletedSearch, setDeletedSearch] = useState('');

  // B10 Visit Tracking state
  const [vtSearch, setVtSearch] = useState('');

  // B12 Client Infection Logs state
  const [infStart, setInfStart] = useState('');
  const [infEnd, setInfEnd] = useState('');

  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const clientOrders = useMemo(
    () => (orders || []).filter((o: any) => !o.patientId || String(o.patientId) === String(client?.id)),
    [orders, client]
  );

  const clientInfections = useMemo(
    () =>
      (infectionLogs || []).filter((l: any) => {
        if (l.patientId && String(l.patientId) !== String(client?.id)) return false;
        const d = String(l.infectionDate || l.date || '').slice(0, 10);
        if (infStart && d && d < infStart) return false;
        if (infEnd && d && d > infEnd) return false;
        return true;
      }),
    [infectionLogs, client, infStart, infEnd]
  );

  const titleMap: Record<QuickLinkId, string> = {
    'client-profile': `Client Profile – ${clientName}`,
    'medication-profile': `Medication Profile – ${clientName}`,
    'infectious-disease-profile': `Infectious Disease Profile – ${clientName}`,
    'immunization-profile': `Immunization Profile – ${clientName}`,
    'allergy-profile': `Allergy Profile – ${clientName}`,
    'communication-notes': `Communication Notes – ${clientName}`,
    'orders-care-plans': `Orders and Care Plans – ${clientName}`,
    'vital-sign-charts': `Vital Sign Charts – ${clientName}`,
    'deleted-tasks': `Deleted Tasks/Documents History – ${clientName}`,
    'visit-tracking': `Visit Tracking – ${clientName}`,
    'hospitalization-log': `Hospitalization Log – ${clientName}`,
    'infection-logs': `Client Infection Logs – ${clientName}`,
  };

  return (
    <SubWindow title={titleMap[activeLink]} onClose={onClose}>
      {toast && (
        <div className="fixed bottom-6 right-6 z-[60] bg-emerald-600 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {toast}
        </div>
      )}

      {/* B1. CLIENT PROFILE */}
      {activeLink === 'client-profile' && (
        <div className="space-y-4">
          <div className="homecare-subwindow-toolbar flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setPageNum((p) => Math.max(1, p - 1))} className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span>Page {pageNum} of 1</span>
              <button type="button" onClick={() => setPageNum(1)} className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setZoom((z) => Math.max(50, z - 10))} className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700">
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="font-semibold">{zoom}%</span>
              <button type="button" onClick={() => setZoom((z) => Math.min(150, z + 10))} className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700">
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-700 font-semibold">
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
              <button type="button" onClick={() => showToast('Client Profile downloaded.')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold">
                <Download className="w-3.5 h-3.5" /> Download
              </button>
            </div>
          </div>

          <div
            style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}
            className="border border-slate-200 dark:border-slate-700 rounded-xl p-6 bg-white dark:bg-slate-900 space-y-5 text-xs"
          >
            <div className="flex justify-between items-start border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white">{agencyName}</h2>
                <p className="text-slate-500">Standard Home Care • CareOrbit</p>
              </div>
              <span className="text-sm font-bold text-rose-600 uppercase tracking-wider">Client Profile</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl">
              <div><span className="text-slate-400 block">Name</span><strong className="text-slate-900 dark:text-white">{clientName}</strong></div>
              <div><span className="text-slate-400 block">MRN</span><strong>{safeText(client?.mrn)}</strong></div>
              <div><span className="text-slate-400 block">DOB</span><strong>{safeText(client?.dob)}</strong></div>
              <div><span className="text-slate-400 block">Sex</span><strong>{safeText(client?.gender)}</strong></div>
              <div><span className="text-slate-400 block">Phone</span><strong>{safeText(client?.phone)}</strong></div>
              <div><span className="text-slate-400 block">SOC</span><strong>{safeText(client?.startOfCare)}</strong></div>
              <div className="col-span-2"><span className="text-slate-400 block">Address</span><strong>{safeText(client?.address)}</strong></div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <h3 className="font-bold text-rose-600 mb-1">Insurance</h3>
                <p>{safeText(client?.primaryInsurance, 'Private (Self) Pay')}</p>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <h3 className="font-bold text-rose-600 mb-1">Primary Physician</h3>
                <p>{safeText(client?.primaryPhysician, 'Not Assigned')}</p>
              </div>
            </div>

            <div className="text-right text-[11px] text-slate-400 pt-4 border-t border-slate-100 dark:border-slate-800">
              Page {pageNum} of 1
            </div>
          </div>
        </div>
      )}

      {/* B2. MEDICATION PROFILE */}
      {activeLink === 'medication-profile' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs">
            <div><span className="text-slate-400 block">Client</span><strong>{clientName}</strong></div>
            <div><span className="text-slate-400 block">Care Period</span><strong>Current</strong></div>
            <div><span className="text-slate-400 block">Allergies</span><strong>NKDA</strong></div>
            <div><span className="text-slate-400 block">Pharmacy</span><strong>{client?.primaryPharmacy || '—'}</strong></div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs">
              {(['Active', 'Discontinued'] as const).map((t) => (
                <button key={t} type="button" onClick={() => setMedFilter(t)} className={`px-3 py-1.5 rounded-lg font-semibold ${medFilter === t ? 'bg-white dark:bg-slate-700 text-rose-600 shadow-xs' : 'text-slate-500'}`}>
                  {t}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => showToast('Add Medication opened.')} className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold">+ Add Medication</button>
              <button type="button" onClick={() => window.print()} className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold">Print Medication Profile</button>
            </div>
          </div>
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">LS</th>
                  <th className="py-2.5 px-3">Start Date</th>
                  <th className="py-2.5 px-3">Medication &amp; Dosage</th>
                  <th className="py-2.5 px-3">Instructions</th>
                  <th className="py-2.5 px-3">Physician</th>
                  <th className="py-2.5 px-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">No {medFilter.toLowerCase()} medications on file.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* B3. INFECTIOUS DISEASE PROFILE */}
      {activeLink === 'infectious-disease-profile' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input type="text" value={idSearch} onChange={(e) => setIdSearch(e.target.value)} placeholder="Filter by Text..." className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => showToast('COVID-19 Screening modal opened.')} className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold">+ Add COVID-19 Screening</button>
              <button type="button" onClick={() => onNavigate && onNavigate('create-client-infection-log')} className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Infection Log</button>
            </div>
          </div>
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Entered By</th>
                  <th className="py-2.5 px-3">Person Screened</th>
                  <th className="py-2.5 px-3">Type of Screening</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Risk Level</th>
                  <th className="py-2.5 px-3">Results</th>
                  <th className="py-2.5 px-3">Temp</th>
                </tr>
              </thead>
              <tbody>
                <tr><td colSpan={7} className="py-10 text-center text-slate-400">No Infectious Disease Screenings Completed</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* B4. IMMUNIZATION PROFILE */}
      {activeLink === 'immunization-profile' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => showToast('Add Immunization opened.')} className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold">+ Add Immunization</button>
            <button type="button" onClick={() => showToast('Decline/Contraindicate Immunization opened.')} className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Decline/Contraindicate Immunization</button>
          </div>
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Immunization</th>
                  <th className="py-2.5 px-3">Administered?</th>
                  <th className="py-2.5 px-3">Date Administered</th>
                  <th className="py-2.5 px-3">Administered By</th>
                  <th className="py-2.5 px-3">Lot #</th>
                  <th className="py-2.5 px-3">Action</th>
                </tr>
              </thead>
              <tbody>
                <tr><td colSpan={6} className="py-10 text-center text-slate-400">No active immunizations recorded.</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* B5. ALLERGY PROFILE */}
      {activeLink === 'allergy-profile' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs">
              {(['Active', 'Inactive'] as const).map((t) => (
                <button key={t} type="button" onClick={() => setAllergyFilter(t)} className={`px-3 py-1.5 rounded-lg font-semibold ${allergyFilter === t ? 'bg-white dark:bg-slate-700 text-rose-600' : 'text-slate-500'}`}>
                  {t}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => showToast('Add Allergy opened.')} className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold">+ Add Allergy</button>
              <button type="button" onClick={() => window.print()} className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold">Print Allergy Profile</button>
            </div>
          </div>
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Allergy</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Severity</th>
                  <th className="py-2.5 px-3">Reaction</th>
                  <th className="py-2.5 px-3">Treatment</th>
                  <th className="py-2.5 px-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr><td colSpan={6} className="py-10 text-center text-slate-400">No Active Allergy to Display</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* B6. COMMUNICATION NOTES */}
      {activeLink === 'communication-notes' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input type="text" value={commSearch} onChange={(e) => setCommSearch(e.target.value)} placeholder="Filter by Text..." className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 w-64" />
            <button type="button" onClick={() => onNavigate && onNavigate('create-communication-note')} className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold">+ New Comm. Note</button>
          </div>
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Employee Name</th>
                  <th className="py-2.5 px-3">Subject Line</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr><td colSpan={5} className="py-10 text-center text-slate-400">No Communication Notes found.</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* B7. ORDERS AND CARE PLANS */}
      {activeLink === 'orders-care-plans' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs">
              {(['Date Range', 'Care Period'] as const).map((t) => (
                <button key={t} type="button" onClick={() => setOrdersTimeFrame(t)} className={`px-3 py-1.5 rounded-lg font-semibold ${ordersTimeFrame === t ? 'bg-white dark:bg-slate-700 text-rose-600' : 'text-slate-500'}`}>
                  {t}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-slate-400">Date range limited to three months.</span>
          </div>
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Order #</th>
                  <th className="py-2.5 px-3">Subject Line</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Physician</th>
                  <th className="py-2.5 px-3">Order Date</th>
                </tr>
              </thead>
              <tbody>
                {clientOrders.length === 0 ? (
                  <tr><td colSpan={6} className="py-10 text-center text-slate-400">No orders found for this client.</td></tr>
                ) : (
                  clientOrders.slice(0, ordersPageSize).map((o: any) => (
                    <tr key={o.id} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="py-2.5 px-3 font-mono">{o.id?.slice(0, 8)}</td>
                      <td className="py-2.5 px-3 font-semibold">{o.title || o.summary || 'Order'}</td>
                      <td className="py-2.5 px-3">{o.type || 'Physician Order'}</td>
                      <td className="py-2.5 px-3">{o.status || 'Active'}</td>
                      <td className="py-2.5 px-3">{o.physicianName || '—'}</td>
                      <td className="py-2.5 px-3">{String(o.orderDate || o.createdAt || '').slice(0, 10)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="flex justify-between items-center text-xs text-slate-500">
            <span>{clientOrders.length} total results</span>
            <select value={ordersPageSize} onChange={(e) => setOrdersPageSize(Number(e.target.value))} className="px-2 py-1 rounded-lg border border-slate-200">
              <option value={10}>Show 10 entries</option>
              <option value={25}>Show 25 entries</option>
            </select>
          </div>
        </div>
      )}

      {/* B8. VITAL SIGN CHARTS */}
      {activeLink === 'vital-sign-charts' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs">
              {(['Charts', 'Log'] as const).map((t) => (
                <button key={t} type="button" onClick={() => setVitalView(t)} className={`px-3 py-1.5 rounded-lg font-semibold ${vitalView === t ? 'bg-white dark:bg-slate-700 text-rose-600' : 'text-slate-500'}`}>
                  Vital Signs {t}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => showToast('Vitals refreshed.')} className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold">Refresh</button>
          </div>
          <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
            No vital sign readings recorded for {clientName} yet.
          </div>
        </div>
      )}

      {/* B9. DELETED TASKS/DOCUMENTS */}
      {activeLink === 'deleted-tasks' && (
        <div className="space-y-4">
          <input type="text" value={deletedSearch} onChange={(e) => setDeletedSearch(e.target.value)} placeholder="Filter by Text..." className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 w-64" />
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Task/Document</th>
                  <th className="py-2.5 px-3">Scheduled Time</th>
                  <th className="py-2.5 px-3">Actual Time</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">User</th>
                  <th className="py-2.5 px-3">Action</th>
                </tr>
              </thead>
              <tbody>
                <tr><td colSpan={6} className="py-10 text-center text-slate-400">No deleted tasks or documents found.</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* B10. VISIT TRACKING */}
      {activeLink === 'visit-tracking' && (
        <div className="space-y-4">
          <input type="text" value={vtSearch} onChange={(e) => setVtSearch(e.target.value)} placeholder="Filter by Text..." className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 w-64" />
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Tracking Type</th>
                  <th className="py-2.5 px-3">Task</th>
                  <th className="py-2.5 px-3">Task Date</th>
                  <th className="py-2.5 px-3">Reason</th>
                  <th className="py-2.5 px-3">Employee</th>
                  <th className="py-2.5 px-3">Performed By</th>
                </tr>
              </thead>
              <tbody>
                <tr><td colSpan={6} className="py-10 text-center text-slate-400">No Visit Tracking found.</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* B11. HOSPITALIZATION LOG */}
      {activeLink === 'hospitalization-log' && (
        <div className="space-y-4">
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Source</th>
                  <th className="py-2.5 px-3">In Date</th>
                  <th className="py-2.5 px-3">End Date</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Last Home Visit</th>
                  <th className="py-2.5 px-3">User</th>
                  <th className="py-2.5 px-3">Facility</th>
                  <th className="py-2.5 px-3">Unit</th>
                  <th className="py-2.5 px-3">Contact</th>
                  <th className="py-2.5 px-3">Payment Source</th>
                  <th className="py-2.5 px-3">Preventable</th>
                  <th className="py-2.5 px-3">Follow Up</th>
                </tr>
              </thead>
              <tbody>
                <tr><td colSpan={12} className="py-10 text-center text-slate-400">No Hospitalization Logs found.</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* B12. CLIENT INFECTION LOGS */}
      {activeLink === 'infection-logs' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <input type="date" value={infStart} onChange={(e) => setInfStart(e.target.value)} className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50" />
              <input type="date" value={infEnd} onChange={(e) => setInfEnd(e.target.value)} className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50" />
            </div>
            <button type="button" onClick={() => onNavigate && onNavigate('create-client-infection-log')} className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold">+ Add Infection</button>
          </div>
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Physician</th>
                  <th className="py-2.5 px-3">Type of Client Infection</th>
                  <th className="py-2.5 px-3">Client Infection Date</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Assigned To</th>
                </tr>
              </thead>
              <tbody>
                {clientInfections.length === 0 ? (
                  <tr><td colSpan={5} className="py-10 text-center text-slate-400">No Record found.</td></tr>
                ) : (
                  clientInfections.map((l: any) => (
                    <tr key={l.id} className="border-t border-slate-100">
                      <td className="py-2.5 px-3">{l.physician || '—'}</td>
                      <td className="py-2.5 px-3">{Array.isArray(l.infectionTypes) ? l.infectionTypes.join(', ') : l.infectionType || '—'}</td>
                      <td className="py-2.5 px-3">{String(l.infectionDate || l.date || '').slice(0, 10)}</td>
                      <td className="py-2.5 px-3">{l.status || 'Open'}</td>
                      <td className="py-2.5 px-3">{l.assignedTo || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </SubWindow>
  );
};
