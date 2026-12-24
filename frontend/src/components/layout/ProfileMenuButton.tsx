import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { User, LayoutGrid, LogOut, X, Mail, Shield, Building2 } from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';

interface ProfileMenuButtonProps {
  onSwitchPanel: () => void;
}

export const ProfileMenuButton: React.FC<ProfileMenuButtonProps> = ({ onSwitchPanel }) => {
  const { authUser: currentUser, organization, logoutAuth } = useHealthcare();
  const [isOpen, setIsOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number }>({ top: 56, right: 16 });
  const menuRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current && !menuRef.current.contains(target) &&
        (!dropdownRef.current || !dropdownRef.current.contains(target))
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setIsProfileModalOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const fullName = currentUser?.fullName || 'User';
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part: string) => part[0]?.toUpperCase() || '')
    .join('') || 'U';

  return (
    <>
      <div className="relative z-[9999]" ref={menuRef}>
        <button
          type="button"
          onClick={() => {
            if (!isOpen && menuRef.current) {
              const rect = menuRef.current.getBoundingClientRect();
              setMenuPos({
                top: rect.bottom + 8,
                right: Math.max(8, window.innerWidth - rect.right),
              });
            }
            setIsOpen((prev) => !prev);
          }}
          title="Account & Panel Menu"
          aria-label="Profile menu"
          aria-expanded={isOpen}
          className="h-9 w-9 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 flex items-center justify-center text-xs font-bold hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors cursor-pointer"
        >
          {initials}
        </button>

        {isOpen && createPortal(
          <div
            ref={dropdownRef}
            style={{ top: `${menuPos.top}px`, right: `${menuPos.right}px` }}
            className="fixed w-60 rounded-xl bg-white dark:bg-charcoal-900 border border-pearl-200 dark:border-charcoal-700 shadow-xl py-1.5 z-[9999]"
          >
            <div className="px-3.5 py-2.5 border-b border-pearl-100 dark:border-charcoal-800">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{fullName}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{currentUser?.email || ''}</p>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                setIsProfileModalOpen(true);
              }}
              className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-pearl-50 dark:hover:bg-charcoal-800 flex items-center gap-2.5 cursor-pointer"
            >
              <User size={14} className="text-slate-500" />
              Profile
            </button>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onSwitchPanel();
              }}
              className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-pearl-50 dark:hover:bg-charcoal-800 flex items-center gap-2.5 cursor-pointer"
            >
              <LayoutGrid size={14} className="text-slate-500" />
              Switch Panel
            </button>

            <div className="my-1 border-t border-pearl-100 dark:border-charcoal-800" />

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                logoutAuth();
              }}
              className="w-full px-3.5 py-2 text-left text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2.5 cursor-pointer"
            >
              <LogOut size={14} />
              Logout
            </button>
          </div>,
          document.body
        )}
      </div>

      {isProfileModalOpen && createPortal(
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-charcoal-900 border border-pearl-200 dark:border-charcoal-700 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-pearl-100 dark:border-charcoal-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Profile Details</h3>
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex items-center gap-3.5">
                <div className="h-12 w-12 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 flex items-center justify-center text-base font-bold">
                  {initials}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{fullName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                    {String(currentUser?.role || 'Staff').replace(/_/g, ' ')}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-pearl-100 dark:border-charcoal-800 text-xs">
                <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
                  <Mail size={14} className="text-slate-400 shrink-0" />
                  <span>{currentUser?.email || 'Not provided'}</span>
                </div>
                <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
                  <Shield size={14} className="text-slate-400 shrink-0" />
                  <span className="capitalize">{String(currentUser?.role || 'Staff').replace(/_/g, ' ')}</span>
                </div>
                <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
                  <Building2 size={14} className="text-slate-400 shrink-0" />
                  <span>{organization?.name || 'CareOrbit Agency'}</span>
                </div>
              </div>
            </div>
            <div className="px-5 py-3 bg-pearl-50 dark:bg-charcoal-800/50 border-t border-pearl-100 dark:border-charcoal-800 flex justify-end">
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(false)}
                className="px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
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
