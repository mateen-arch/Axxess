import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Search,
  Star,
  GripVertical,
  Ban,
  CheckCircle2,
  AlertTriangle,
  Save,
  Trash2,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';

interface HomeCareStaffPreferencesModalProps {
  client: any;
  onClose: () => void;
  onSaved?: () => void;
}

interface CaregiverItem {
  id: string;
  name: string;
  credential: string;
}

interface StaffPreferencesData {
  doNotSend: string[];
  oriented: string[];
  favorites: string[];
  familyProviders: string[];
}

export const HomeCareStaffPreferencesModal: React.FC<HomeCareStaffPreferencesModalProps> = ({
  client,
  onClose,
  onSaved,
}) => {
  const { clinicians } = useHealthcare();
  const clientName = client
    ? `${client.lastName || ''}, ${client.firstName || ''}`.replace(/^,\s*/, '') || client.name || 'Client'
    : 'Client';

  const storageKey = `careorbit_staff_prefs_${client?.id || 'none'}`;

  const [agencyUsers, setAgencyUsers] = useState<any[]>([]);
  const [filterText, setFilterText] = useState('');
  const [doNotSend, setDoNotSend] = useState<string[]>([]);
  const [oriented, setOriented] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [familyProviders, setFamilyProviders] = useState<string[]>([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverZone, setDragOverZone] = useState<'caregivers' | 'doNotSend' | 'oriented' | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    const fn = (api as any).getAgencyUsers;
    if (typeof fn === 'function') {
      fn()
        .then((res: any) => {
          const list = Array.isArray(res) ? res : res?.users || [];
          setAgencyUsers(list);
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    const existing: Partial<StaffPreferencesData> | undefined = client?.staffPreferences;
    let loaded: StaffPreferencesData | null = null;
    if (existing && typeof existing === 'object') {
      loaded = {
        doNotSend: Array.isArray(existing.doNotSend) ? existing.doNotSend : [],
        oriented: Array.isArray(existing.oriented) ? existing.oriented : [],
        favorites: Array.isArray(existing.favorites) ? existing.favorites : [],
        familyProviders: Array.isArray(existing.familyProviders) ? existing.familyProviders : [],
      };
    } else {
      try {
        const cached = localStorage.getItem(storageKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          loaded = {
            doNotSend: Array.isArray(parsed.doNotSend) ? parsed.doNotSend : [],
            oriented: Array.isArray(parsed.oriented) ? parsed.oriented : [],
            favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
            familyProviders: Array.isArray(parsed.familyProviders) ? parsed.familyProviders : [],
          };
        }
      } catch {}
    }
    if (loaded) {
      setDoNotSend(loaded.doNotSend);
      setOriented(loaded.oriented);
      setFavorites(loaded.favorites);
      setFamilyProviders(loaded.familyProviders);
    }
  }, [client, storageKey]);

  const allCaregivers = useMemo<CaregiverItem[]>(() => {
    const map = new Map<string, CaregiverItem>();
    const add = (idRaw: unknown, nameRaw: unknown, credRaw?: unknown) => {
      const id = String(idRaw || '').trim();
      const name = String(nameRaw || '').trim();
      if (!name) return;
      const key = id || name.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          id: id || name,
          name,
          credential: String(credRaw || '').trim(),
        });
      }
    };

    (clinicians || []).forEach((c: any) => {
      const name = c.name || `${c.firstName || ''} ${c.lastName || ''}`.trim();
      add(c.id || c.userId || name, name, c.credentials || c.credential || c.discipline || c.role);
    });

    (agencyUsers || []).forEach((u: any) => {
      const name = u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.fullName || u.email;
      add(u.id || u.userId || name, name, u.credentials || u.credential || u.roleLabel || u.role);
    });

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [clinicians, agencyUsers]);

  const caregiverById = useMemo(() => {
    const m = new Map<string, CaregiverItem>();
    allCaregivers.forEach((c) => m.set(c.id, c));
    return m;
  }, [allCaregivers]);

  const availableCaregivers = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return allCaregivers.filter((c) => {
      if (doNotSend.includes(c.id) || oriented.includes(c.id)) return false;
      if (q && !`${c.name} ${c.credential}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allCaregivers, doNotSend, oriented, filterText]);

  const moveToZone = (id: string, target: 'caregivers' | 'doNotSend' | 'oriented') => {
    setDoNotSend((prev) => prev.filter((x) => x !== id));
    setOriented((prev) => prev.filter((x) => x !== id));
    if (target === 'doNotSend') {
      setDoNotSend((prev) => (prev.includes(id) ? prev : [...prev, id]));
    } else if (target === 'oriented') {
      setOriented((prev) => (prev.includes(id) ? prev : [...prev, id]));
    }
  };

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleFamilyProvider = (id: string) => {
    setFamilyProviders((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleDrop = (target: 'caregivers' | 'doNotSend' | 'oriented', e: React.DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggedId;
    setDragOverZone(null);
    setDraggedId(null);
    if (!id) return;
    moveToZone(id, target);
  };

  const handleSave = async () => {
    const payload: StaffPreferencesData = {
      doNotSend,
      oriented,
      favorites,
      familyProviders,
    };
    setSaving(true);
    try {
      try {
        localStorage.setItem(storageKey, JSON.stringify(payload));
      } catch {}
      if (client?.id) {
        try {
          await api.updatePatient(String(client.id), { staffPreferences: payload });
        } catch {
          // Retain localStorage save even if backend schema omits staffPreferences
        }
      }
      showToast('success', 'Staff preferences saved.');
      onSaved?.();
      setTimeout(() => onClose(), 450);
    } finally {
      setSaving(false);
    }
  };

  const renderBadges = (id: string) => {
    const isFav = favorites.includes(id);
    const isOri = oriented.includes(id);
    const isFam = familyProviders.includes(id);
    return (
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleFavorite(id);
          }}
          title={isFav ? 'Remove Favorite Staff' : 'Mark as Favorite Staff'}
          className="p-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
        >
          <Star
            className={`w-3.5 h-3.5 ${
              isFav
                ? 'fill-amber-400 text-amber-500'
                : isOri
                  ? 'text-amber-500'
                  : 'text-slate-300 dark:text-slate-600'
            }`}
          />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleFamilyProvider(id);
          }}
          title={isFam ? 'Remove Family Provider' : 'Mark as Family Provider'}
          className={`w-4 h-4 rounded text-[9px] font-black leading-none flex items-center justify-center border cursor-pointer ${
            isFam
              ? 'bg-rose-700 border-rose-700 text-white'
              : 'border-slate-300 dark:border-slate-600 text-slate-400 hover:border-slate-500'
          }`}
        >
          F
        </button>
      </div>
    );
  };

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="flex flex-col w-full max-w-5xl max-h-[90vh] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-rose-700 to-rose-800 text-white shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-black tracking-wide truncate">
              Staff Preferences — {clientName}
            </h2>
            <p className="text-[11px] text-rose-100/90">
              Drag and drop caregivers (or use quick actions) to manage Do Not Send and Oriented lists.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg hover:bg-white/20 text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toast */}
        {toast && (
          <div
            className={`mx-5 mt-3 px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 ${
              toast.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        {/* Body - 3 Lists */}
        <div className="flex-1 overflow-auto p-5 grid grid-cols-1 md:grid-cols-3 gap-4 min-h-[340px]">
          {/* Caregivers */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverZone('caregivers');
            }}
            onDragLeave={() => setDragOverZone(null)}
            onDrop={(e) => handleDrop('caregivers', e)}
            className={`flex flex-col rounded-xl border bg-slate-50/60 dark:bg-slate-800/40 overflow-hidden transition-colors ${
              dragOverZone === 'caregivers'
                ? 'border-rose-500 ring-2 ring-rose-500/20'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Caregivers
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {availableCaregivers.length}
                </span>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Type here to filter caregiver list."
                  className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1.5 max-h-[340px]">
              {availableCaregivers.length === 0 ? (
                <div className="text-center text-xs text-slate-400 py-8">
                  No caregivers available.
                </div>
              ) : (
                availableCaregivers.map((cg) => (
                  <div
                    key={cg.id}
                    draggable
                    onDragStart={(e) => {
                      setDraggedId(cg.id);
                      e.dataTransfer.setData('text/plain', cg.id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverZone(null);
                    }}
                    className="group flex items-center gap-2 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-rose-300 cursor-grab active:cursor-grabbing"
                  >
                    <GripVertical className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {cg.name}
                      </div>
                      {cg.credential && (
                        <div className="text-[10px] text-slate-500 truncate">{cg.credential}</div>
                      )}
                    </div>
                    {renderBadges(cg.id)}
                    <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveToZone(cg.id, 'doNotSend')}
                        title="Move to Do Not Send"
                        className="p-1 rounded hover:bg-rose-100 text-rose-600 cursor-pointer"
                      >
                        <Ban className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveToZone(cg.id, 'oriented')}
                        title="Move to Oriented"
                        className="p-1 rounded hover:bg-emerald-100 text-emerald-600 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Do Not Send */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverZone('doNotSend');
            }}
            onDragLeave={() => setDragOverZone(null)}
            onDrop={(e) => handleDrop('doNotSend', e)}
            className={`flex flex-col rounded-xl border bg-rose-50/30 dark:bg-rose-950/15 overflow-hidden transition-colors ${
              dragOverZone === 'doNotSend'
                ? 'border-rose-500 ring-2 ring-rose-500/20'
                : 'border-rose-200 dark:border-rose-900/60'
            }`}
          >
            <div className="px-3.5 py-2.5 border-b border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-rose-700 dark:text-rose-400">
                Do Not Send
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300">
                {doNotSend.length}
              </span>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1.5 max-h-[380px]">
              {doNotSend.length === 0 ? (
                <div className="h-full min-h-[180px] flex flex-col items-center justify-center text-center text-xs text-slate-400 px-4 border-2 border-dashed border-rose-200/70 dark:border-rose-900/50 rounded-lg">
                  <Ban className="w-5 h-5 mb-1.5 text-rose-300" />
                  <span>Drop caregivers here who should not be assigned to this client.</span>
                </div>
              ) : (
                doNotSend.map((id) => {
                  const cg = caregiverById.get(id) || { id, name: id, credential: '' };
                  return (
                    <div
                      key={id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedId(id);
                        e.dataTransfer.setData('text/plain', id);
                      }}
                      className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 cursor-grab"
                    >
                      <GripVertical className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {cg.name}
                        </div>
                        {cg.credential && (
                          <div className="text-[10px] text-slate-500 truncate">{cg.credential}</div>
                        )}
                      </div>
                      {renderBadges(id)}
                      <button
                        type="button"
                        onClick={() => moveToZone(id, 'caregivers')}
                        title="Remove from Do Not Send"
                        className="p-1 rounded hover:bg-rose-100 text-rose-600 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Oriented */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverZone('oriented');
            }}
            onDragLeave={() => setDragOverZone(null)}
            onDrop={(e) => handleDrop('oriented', e)}
            className={`flex flex-col rounded-xl border bg-emerald-50/30 dark:bg-emerald-950/15 overflow-hidden transition-colors ${
              dragOverZone === 'oriented'
                ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                : 'border-emerald-200 dark:border-emerald-900/60'
            }`}
          >
            <div className="px-3.5 py-2.5 border-b border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900 flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Oriented
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                {oriented.length}
              </span>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1.5 max-h-[380px]">
              {oriented.length === 0 ? (
                <div className="h-full min-h-[180px] flex flex-col items-center justify-center text-center text-xs text-slate-400 px-4 border-2 border-dashed border-emerald-200/70 dark:border-emerald-900/50 rounded-lg">
                  <Star className="w-5 h-5 mb-1.5 text-emerald-300" />
                  <span>Drop caregivers here who are oriented to this client.</span>
                </div>
              ) : (
                oriented.map((id) => {
                  const cg = caregiverById.get(id) || { id, name: id, credential: '' };
                  return (
                    <div
                      key={id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedId(id);
                        e.dataTransfer.setData('text/plain', id);
                      }}
                      className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900 cursor-grab"
                    >
                      <GripVertical className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {cg.name}
                        </div>
                        {cg.credential && (
                          <div className="text-[10px] text-slate-500 truncate">{cg.credential}</div>
                        )}
                      </div>
                      {renderBadges(id)}
                      <button
                        type="button"
                        onClick={() => moveToZone(id, 'caregivers')}
                        title="Remove from Oriented"
                        className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Legend & Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-bold uppercase text-[10px] tracking-wider text-slate-400">Legend:</span>
            <span className="inline-flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
              Favorite Staff
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-amber-500" />
              Oriented Staff
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded bg-rose-700 text-white text-[9px] font-black inline-flex items-center justify-center">
                F
              </span>
              Family Provider
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 h-9 px-5 rounded-xl bg-rose-700 hover:bg-rose-800 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
