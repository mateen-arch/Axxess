import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Share2,
  Paperclip,
  MoreHorizontal,
  X,
  UserX,
  MapPin,
  Trash2,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';
import type { Referral } from '../../types';

interface ReferralActionControlsProps {
  item: Referral;
  onDelete: (id: string) => void;
  onToast: (msg: string) => void;
}

export const ReferralActionControls: React.FC<ReferralActionControlsProps> = ({
  item,
  onDelete,
  onToast,
}) => {
  const { clinicians, updateReferral } = useHealthcare();
  const branches = useAgencyBranches();

  const [menuOpen, setMenuOpen] = useState(false);
  const [referModalOpen, setReferModalOpen] = useState(false);
  const [nonAdmitModalOpen, setNonAdmitModalOpen] = useState(false);
  const [nonAdmitDate, setNonAdmitDate] = useState('');
  const [nonAdmitReason, setNonAdmitReason] = useState('');
  const [nonAdmitComments, setNonAdmitComments] = useState('');
  const [nearbyModalOpen, setNearbyModalOpen] = useState(false);
  const [docsModalOpen, setDocsModalOpen] = useState(false);
  const [attachedDocs, setAttachedDocs] = useState<Array<{ id: string; name: string; size: string; addedAt: string }>>(() => {
    try {
      const raw = localStorage.getItem(`careorbit_ref_docs_${item.id}`);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [empSearch, setEmpSearch] = useState('');
  const [empDistance, setEmpDistance] = useState('15');
  const [empCredential, setEmpCredential] = useState('All');
  const [nonAdmit, setNonAdmit] = useState<'No' | 'Yes'>('No');
  const [referTo, setReferTo] = useState('');
  const [branch, setBranch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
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

  const handleReferSave = async () => {
    if (!referTo || !branch) {
      setError('Refer To and Branch are required.');
      return;
    }
    setError(null);
    await updateReferral(item.id, {
      status: nonAdmit === 'Yes' ? 'declined' : item.status,
      branch,
      notes: `${item.notes ? item.notes + ' | ' : ''}Referred to ${referTo} (${branch})${nonAdmit === 'Yes' ? ' [Non-Admit]' : ''}`,
    });
    setReferModalOpen(false);
    onToast(`Referral updated: ${referTo} (${branch})`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const next = [
      ...attachedDocs,
      {
        id: `${Date.now()}`,
        name: file.name,
        size: `${Math.max(1, Math.round(file.size / 1024))} KB`,
        addedAt: new Date().toLocaleDateString(),
      },
    ];
    setAttachedDocs(next);
    try {
      localStorage.setItem(`careorbit_ref_docs_${item.id}`, JSON.stringify(next));
    } catch {}
    onToast(`Attached "${file.name}" to ${item.patientName}`);
    e.target.value = '';
  };

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setNonAdmit('No');
          setReferTo('');
          setBranch(item.branch || '');
          setError(null);
          setReferModalOpen(true);
        }}
        className="p-1.5 rounded-xl text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
        title="Refer patient to another provider"
      >
        <Share2 size={14} />
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setDocsModalOpen(true);
        }}
        className="p-1.5 rounded-xl text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
        title="Attach document"
      >
        <Paperclip size={14} />
      </button>
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onClick={(e) => e.stopPropagation()}
        onChange={handleFileChange}
      />

      <div ref={menuRef} className="relative inline-block" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-pearl-100 dark:hover:bg-charcoal-750 transition-colors"
          title="More actions"
        >
          <MoreHorizontal size={14} />
        </button>

        {menuOpen && (
          <div className="absolute right-0 mt-1 w-48 bg-white dark:bg-charcoal-800 border border-slate-200 dark:border-charcoal-700 rounded-lg shadow-lg z-40 py-1 text-left">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setNonAdmitDate(new Date().toISOString().split('T')[0]);
                setNonAdmitReason('');
                setNonAdmitComments('');
                setError(null);
                setNonAdmitModalOpen(true);
              }}
              className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-charcoal-700 flex items-center gap-2"
            >
              <UserX size={13} />
              Non-Admit
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setNearbyModalOpen(true);
              }}
              className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-charcoal-700 flex items-center gap-2"
            >
              <MapPin size={13} />
              Find Nearby Employees
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                if (window.confirm(`Delete referral for ${item.patientName}?`)) {
                  onDelete(item.id);
                  onToast('Referral removed');
                }
              }}
              className="w-full px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 border-t border-slate-100 dark:border-charcoal-700 mt-0.5 pt-1.5"
            >
              <Trash2 size={13} />
              Delete
            </button>
          </div>
        )}
      </div>

      {referModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="bg-white dark:bg-charcoal-900 rounded-xl shadow-xl border border-slate-200 dark:border-charcoal-700 w-full max-w-2xl p-6 space-y-5 text-left">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-charcoal-700 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Refer Patient to Another Provider
              </h3>
              <button
                type="button"
                onClick={() => setReferModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Classify Patient as Non-Admit <span className="text-rose-600">*</span>
                </label>
                <div className="flex items-center gap-5 pt-1">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="radio"
                      name="nonAdmit"
                      checked={nonAdmit === 'No'}
                      onChange={() => setNonAdmit('No')}
                      className="accent-blue-600"
                    />
                    No
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="radio"
                      name="nonAdmit"
                      checked={nonAdmit === 'Yes'}
                      onChange={() => setNonAdmit('Yes')}
                      className="accent-blue-600"
                    />
                    Yes
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Refer To:<span className="text-rose-600">*</span>
                </label>
                <select
                  value={referTo}
                  onChange={(e) => setReferTo(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-charcoal-800 border border-slate-300 dark:border-charcoal-700 rounded-lg text-slate-700 dark:text-slate-200"
                >
                  <option value="">Select Solution</option>
                  <option value="Home Health">Home Health</option>
                  <option value="Home Care">Home Care</option>
                  <option value="Hospice">Hospice</option>
                  <option value="External Provider">External Provider</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Branch:<span className="text-rose-600">*</span>
                </label>
                <select
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-charcoal-800 border border-slate-300 dark:border-charcoal-700 rounded-lg text-slate-700 dark:text-slate-200"
                >
                  <option value="">Select Branch</option>
                  {branches.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {error && <p className="text-xs text-rose-600">{error}</p>}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-charcoal-700">
              <button
                type="button"
                onClick={() => setReferModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReferSave}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg"
              >
                Save
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {nonAdmitModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="bg-white dark:bg-charcoal-900 rounded-xl shadow-xl border border-slate-200 dark:border-charcoal-700 w-full max-w-2xl p-6 space-y-5 text-left">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-charcoal-700 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Non-Admit — {item.patientName}
              </h3>
              <button
                type="button"
                onClick={() => setNonAdmitModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Non-Admit Date <span className="text-rose-600">*</span>
                </label>
                <input
                  type="date"
                  value={nonAdmitDate}
                  onChange={(e) => setNonAdmitDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-charcoal-800 border border-slate-300 dark:border-charcoal-700 rounded-lg text-slate-700 dark:text-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Non-Admit Reason <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={nonAdmitReason}
                  onChange={(e) => setNonAdmitReason(e.target.value)}
                  placeholder="Enter Non-Admit Reason"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-charcoal-800 border border-slate-300 dark:border-charcoal-700 rounded-lg text-slate-700 dark:text-slate-200"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Comments
              </label>
              <textarea
                rows={4}
                value={nonAdmitComments}
                onChange={(e) => setNonAdmitComments(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-charcoal-800 border border-slate-300 dark:border-charcoal-700 rounded-lg text-slate-700 dark:text-slate-200"
              />
            </div>

            {error && <p className="text-xs text-rose-600">{error}</p>}

            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={async () => {
                  if (!nonAdmitDate || !nonAdmitReason.trim()) {
                    setError('Non-Admit Date and Non-Admit Reason are required.');
                    return;
                  }
                  setError(null);
                  await updateReferral(item.id, {
                    status: 'declined',
                    notes: `${item.notes ? item.notes + ' | ' : ''}Non-Admit (${nonAdmitDate}): ${nonAdmitReason.trim()}${nonAdmitComments.trim() ? ` - ${nonAdmitComments.trim()}` : ''}`,
                  });
                  setNonAdmitModalOpen(false);
                  onToast(`${item.patientName} marked as Non-Admit`);
                }}
                className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
              >
                Non-Admit
              </button>
              <button
                type="button"
                onClick={() => setNonAdmitModalOpen(false)}
                className="px-5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {nearbyModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="bg-white dark:bg-charcoal-900 rounded-xl shadow-2xl border border-slate-200 dark:border-charcoal-700 w-full max-w-5xl h-[540px] flex overflow-hidden text-left">
            {/* Left Filter & Results Sidebar */}
            <div className="w-80 shrink-0 border-r border-slate-200 dark:border-charcoal-700 flex flex-col bg-white dark:bg-charcoal-900">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-charcoal-700 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Find Nearby Employees
                </h3>
                <div className="flex items-center gap-3 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setEmpSearch('');
                      setEmpDistance('15');
                      setEmpCredential('All');
                    }}
                    className="text-blue-600 hover:text-blue-800"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setNearbyModalOpen(false)}
                    className="text-blue-600 hover:text-blue-800"
                  >
                    Done
                  </button>
                </div>
              </div>

              <div className="p-4 space-y-3 border-b border-slate-100 dark:border-charcoal-800">
                <div className="grid grid-cols-3 items-center gap-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Search
                  </label>
                  <input
                    type="text"
                    value={empSearch}
                    onChange={(e) => setEmpSearch(e.target.value)}
                    placeholder="Search by Name"
                    className="col-span-2 px-2.5 py-1.5 text-xs bg-white dark:bg-charcoal-800 border border-slate-300 dark:border-charcoal-700 rounded"
                  />
                </div>
                <div className="grid grid-cols-3 items-center gap-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Distance
                  </label>
                  <select
                    value={empDistance}
                    onChange={(e) => setEmpDistance(e.target.value)}
                    className="col-span-2 px-2.5 py-1.5 text-xs bg-white dark:bg-charcoal-800 border border-slate-300 dark:border-charcoal-700 rounded"
                  >
                    <option value="5">5 miles</option>
                    <option value="10">10 miles</option>
                    <option value="15">15 miles</option>
                    <option value="25">25 miles</option>
                    <option value="50">50 miles</option>
                  </select>
                </div>
                <div className="grid grid-cols-3 items-center gap-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Credentials
                  </label>
                  <select
                    value={empCredential}
                    onChange={(e) => setEmpCredential(e.target.value)}
                    className="col-span-2 px-2.5 py-1.5 text-xs bg-white dark:bg-charcoal-800 border border-slate-300 dark:border-charcoal-700 rounded"
                  >
                    <option value="All">All Selected</option>
                    {Array.from(
                      new Set(
                        clinicians
                          .map((c) => c.title || '')
                          .filter(Boolean)
                      )
                    ).map((cred) => (
                      <option key={cred} value={cred}>
                        {cred}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 divide-y divide-slate-100 dark:divide-charcoal-800">
                {(() => {
                  const q = empSearch.trim().toLowerCase();
                  const filtered = clinicians.filter((c) => {
                    if (q && !c.name.toLowerCase().includes(q)) return false;
                    if (empCredential !== 'All' && (c.title || '') !== empCredential) return false;
                    return true;
                  });
                  if (filtered.length === 0) {
                    return (
                      <p className="text-xs text-slate-500 py-4 px-1">
                        No employees found
                      </p>
                    );
                  }
                  return filtered.map((c) => (
                    <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-slate-800 dark:text-slate-200">{c.name}</p>
                        <p className="text-slate-500">{c.title || 'Clinician'}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                        {empDistance} mi
                      </span>
                    </div>
                  ));
                })()}
              </div>
            </div>

            {/* Right Interactive Map */}
            <div className="flex-1 bg-slate-100 dark:bg-charcoal-800 relative flex flex-col">
              <iframe
                title="Nearby Employees Map"
                className="w-full h-full border-0"
                loading="lazy"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=-71.10%2C42.27%2C-71.04%2C42.31&layer=mapnik&marker=42.29%2C-71.07`}
              />
            </div>
          </div>
        </div>,
        document.body
      )}

      {docsModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="bg-white dark:bg-charcoal-900 rounded-xl shadow-xl border border-slate-200 dark:border-charcoal-700 w-full max-w-lg p-5 space-y-4 text-left">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-charcoal-700 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Referral Documents — {item.patientName}
              </h3>
              <button
                type="button"
                onClick={() => setDocsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>
            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-charcoal-800">
              {attachedDocs.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No documents attached to this referral yet.
                </p>
              ) : (
                attachedDocs.map((doc) => (
                  <div key={doc.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-slate-800 dark:text-slate-200">{doc.name}</p>
                      <p className="text-slate-500">{doc.size} • Added {doc.addedAt}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-charcoal-700">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg"
              >
                Add Document
              </button>
              <button
                type="button"
                onClick={() => setDocsModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};
