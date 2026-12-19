import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal, X, Trash2, UserCheck, FileText, User, ClipboardList } from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';

export interface ScheduleVisitRecord {
  id: string;
  patientId?: string;
  patientName?: string;
  clinicianId?: string;
  clinicianName?: string;
  visitType?: string;
  taskName?: string;
  scheduledDate?: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  status?: string;
  branch?: string;
  comments?: string;
  notes?: string;
}

interface ScheduleVisitActionMenuProps {
  visit: ScheduleVisitRecord;
  contextType?: 'employee' | 'patient';
  onRefresh?: () => void;
}

export const ScheduleVisitActionMenu: React.FC<ScheduleVisitActionMenuProps> = ({
  visit,
  contextType = 'employee',
  onRefresh,
}) => {
  const { clinicians, setCurrentWebsite, setHomeHealthTab } = useHealthcare();
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState<'reassign' | 'details' | 'delete' | null>(null);
  const [selectedClinicianId, setSelectedClinicianId] = useState(visit.clinicianId || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleReassignSave = async () => {
    const clinician = clinicians.find((c) => c.id === selectedClinicianId);
    if (!clinician) {
      setError('Please select an employee.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.reassignScheduleCenterVisit({
        visitId: visit.id,
        clinicianId: clinician.id,
        clinicianName: clinician.name,
      });
      onRefresh?.();
      setModal(null);
    } catch (err: any) {
      setError(err?.message || 'Failed to reassign visit.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    setSaving(true);
    setError(null);
    try {
      await api.deleteScheduleVisit(visit.id);
      onRefresh?.();
      setModal(null);
    } catch (err: any) {
      setError(err?.message || 'Failed to delete visit.');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenProfile = () => {
    setMenuOpen(false);
    if (contextType === 'patient') {
      setCurrentWebsite('central');
      window.history.pushState({}, '', '/central/patients/charts');
      window.dispatchEvent(new PopStateEvent('popstate'));
    } else {
      setCurrentWebsite('home_health');
      setHomeHealthTab('edit_profile');
    }
  };

  const handleOpenPatientChart = () => {
    setMenuOpen(false);
    setCurrentWebsite('central');
    window.history.pushState({}, '', '/central/patients/charts');
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  return (
    <div ref={menuRef} className="relative inline-block" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setMenuOpen((o) => !o);
        }}
        className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-charcoal-700 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors"
        title="Actions"
        aria-label="Visit actions"
      >
        <MoreHorizontal size={14} />
      </button>

      {menuOpen && (
        <div className="absolute right-0 mt-1 w-40 bg-white dark:bg-charcoal-800 border border-slate-200 dark:border-charcoal-700 rounded-lg shadow-lg z-40 py-1 text-left">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setSelectedClinicianId(visit.clinicianId || '');
              setError(null);
              setModal('reassign');
            }}
            className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-charcoal-700 flex items-center gap-2"
          >
            <UserCheck size={13} />
            Reassign
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setModal('details');
            }}
            className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-charcoal-700 flex items-center gap-2"
          >
            <FileText size={13} />
            Details
          </button>
          <button
            type="button"
            onClick={handleOpenProfile}
            className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-charcoal-700 flex items-center gap-2"
          >
            <User size={13} />
            Profile
          </button>
          <button
            type="button"
            onClick={handleOpenPatientChart}
            className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-charcoal-700 flex items-center gap-2"
          >
            <ClipboardList size={13} />
            Patient Chart
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setError(null);
              setModal('delete');
            }}
            className="w-full px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 border-t border-slate-100 dark:border-charcoal-700 mt-0.5 pt-1.5"
          >
            <Trash2 size={13} />
            Delete
          </button>
        </div>
      )}

      {modal === 'reassign' && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white dark:bg-charcoal-900 rounded-xl shadow-xl border border-slate-200 dark:border-charcoal-700 w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Reassign Visit</h3>
              <button type="button" onClick={() => setModal(null)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                Patient: <span className="font-semibold text-slate-800 dark:text-slate-200">{visit.patientName || 'N/A'}</span>
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Select Employee
                </label>
                <select
                  value={selectedClinicianId}
                  onChange={(e) => setSelectedClinicianId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-charcoal-800 border border-slate-300 dark:border-charcoal-700 rounded-lg"
                >
                  <option value="">-- Select Employee --</option>
                  {clinicians.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              {error && <p className="text-xs text-rose-600">{error}</p>}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleReassignSave}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {modal === 'details' && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white dark:bg-charcoal-900 rounded-xl shadow-xl border border-slate-200 dark:border-charcoal-700 w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Visit Details</h3>
              <button type="button" onClick={() => setModal(null)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block">Patient</span>
                <span className="font-semibold text-slate-900 dark:text-white">{visit.patientName || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Employee</span>
                <span className="font-semibold text-slate-900 dark:text-white">{visit.clinicianName || 'Unassigned'}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Task / Visit Type</span>
                <span className="font-semibold text-slate-900 dark:text-white">{visit.visitType || visit.taskName || 'Visit'}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Status</span>
                <span className="font-semibold text-slate-900 dark:text-white">{visit.status || 'Scheduled'}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Date</span>
                <span className="font-semibold text-slate-900 dark:text-white">{visit.scheduledDate || visit.date || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Time</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {visit.startTime ? `${visit.startTime}${visit.endTime ? ` - ${visit.endTime}` : ''}` : 'N/A'}
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500 block">Branch</span>
                <span className="font-semibold text-slate-900 dark:text-white">{visit.branch || 'N/A'}</span>
              </div>
              {(visit.comments || visit.notes) && (
                <div className="col-span-2">
                  <span className="text-slate-500 block">Comments</span>
                  <span className="text-slate-800 dark:text-slate-200">{visit.comments || visit.notes}</span>
                </div>
              )}
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {modal === 'delete' && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white dark:bg-charcoal-900 rounded-xl shadow-xl border border-slate-200 dark:border-charcoal-700 w-full max-w-sm p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Delete Visit</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Are you sure you want to delete this?
            </p>
            {error && <p className="text-xs text-rose-600">{error}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleDeleteConfirm}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg disabled:opacity-50"
              >
                {saving ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
