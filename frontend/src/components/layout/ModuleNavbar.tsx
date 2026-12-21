import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, ChevronRight, Menu, X } from 'lucide-react';

export interface ModuleNavItem {
  id: string;
  label: string;
  badge?: string;
  children?: ModuleNavItem[];
}

interface ModuleNavbarProps {
  groups: ModuleNavItem[];
  current: string;
  onSelect: (id: string) => void;
}

const hasActiveChild = (item: ModuleNavItem, current: string): boolean => {
  if (item.id === current) return true;
  return Boolean(item.children?.some((child) => hasActiveChild(child, current)));
};

export const ModuleNavbar: React.FC<ModuleNavbarProps> = ({ groups, current, onSelect }) => {
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [openPath, setOpenPath] = useState<string[]>([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState<Record<string, boolean>>({});

  const navRef = useRef<HTMLElement>(null);
  const groupCloseTimerRef = useRef<number | null>(null);
  const pathCloseTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (groupCloseTimerRef.current !== null) {
      window.clearTimeout(groupCloseTimerRef.current);
      groupCloseTimerRef.current = null;
    }
    if (pathCloseTimerRef.current !== null) {
      window.clearTimeout(pathCloseTimerRef.current);
      pathCloseTimerRef.current = null;
    }
  };

  const closeAll = () => {
    clearTimers();
    setOpenGroup(null);
    setOpenPath([]);
  };

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        closeAll();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeAll();
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimers();
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleGroupEnter = (groupId: string) => {
    clearTimers();
    if (openGroup !== groupId) {
      setOpenGroup(groupId);
      setOpenPath([]);
    }
  };

  const handleGroupLeave = () => {
    clearTimers();
    groupCloseTimerRef.current = window.setTimeout(() => {
      setOpenGroup(null);
      setOpenPath([]);
    }, 220);
  };

  const handleSubItemEnter = (depth: number, itemId: string, isNested: boolean) => {
    if (groupCloseTimerRef.current !== null) {
      window.clearTimeout(groupCloseTimerRef.current);
      groupCloseTimerRef.current = null;
    }
    if (pathCloseTimerRef.current !== null) {
      window.clearTimeout(pathCloseTimerRef.current);
      pathCloseTimerRef.current = null;
    }
    if (isNested) {
      setOpenPath((prev) => [...prev.slice(0, depth), itemId]);
    } else {
      // Hovering a sibling leaf item closes deeper flyouts after a brief hover-intent delay
      pathCloseTimerRef.current = window.setTimeout(() => {
        setOpenPath((prev) => prev.slice(0, depth));
      }, 160);
    }
  };

  const renderDesktopFlyoutItems = (items: ModuleNavItem[], depth = 0): React.ReactNode =>
    items.map((item) => {
      const nested = Boolean(item.children?.length);
      const expanded = openPath[depth] === item.id;
      const isActive = hasActiveChild(item, current);

      return (
        <div
          key={`${depth}-${item.id}`}
          className="relative"
          onMouseEnter={() => handleSubItemEnter(depth, item.id, nested)}
        >
          {nested ? (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenPath((prev) =>
                    prev[depth] === item.id ? prev.slice(0, depth) : [...prev.slice(0, depth), item.id]
                  );
                }}
                aria-expanded={expanded}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                  expanded || isActive
                    ? 'bg-rose-50 text-rose-700 dark:bg-charcoal-800 dark:text-rose-300'
                    : 'text-slate-700 hover:bg-rose-50 hover:text-rose-700 dark:text-slate-200 dark:hover:bg-charcoal-800 dark:hover:text-rose-300'
                }`}
              >
                <span className="truncate">{item.label}</span>
                <ChevronRight
                  size={13}
                  className={`shrink-0 transition-transform ${expanded ? 'translate-x-0.5 text-rose-600 dark:text-rose-400' : 'opacity-60'}`}
                />
              </button>

              {expanded && (
                /* Invisible pl-1.5 hover bridge eliminates any dead zone when moving cursor right */
                <div
                  className="absolute left-full top-0 z-[70] pl-1.5"
                  onMouseEnter={() => {
                    clearTimers();
                    setOpenPath((prev) => [...prev.slice(0, depth), item.id]);
                  }}
                >
                  <div
                    className={`min-w-[230px] rounded-xl border border-pearl-200 bg-white p-1.5 shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-850 ${
                      item.children?.some((c) => Boolean(c.children?.length))
                        ? 'overflow-visible'
                        : 'max-h-[75vh] overflow-y-auto'
                    }`}
                  >
                    {renderDesktopFlyoutItems(item.children!, depth + 1)}
                  </div>
                </div>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                onSelect(item.id);
                closeAll();
                setMobileOpen(false);
              }}
              className={`block w-full rounded-lg px-3 py-2 text-left text-xs transition cursor-pointer hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-charcoal-800 dark:hover:text-rose-300 ${
                current === item.id
                  ? 'bg-rose-50/70 font-bold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                  : 'font-medium text-slate-700 dark:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          )}
        </div>
      );
    });

  const renderMobileItems = (items: ModuleNavItem[], depth = 0): React.ReactNode =>
    items.map((item) => {
      const nested = Boolean(item.children?.length);
      const key = `${depth}-${item.id}`;
      const expanded = Boolean(mobileExpanded[key]);

      if (!nested) {
        return (
          <button
            key={key}
            type="button"
            onClick={() => {
              onSelect(item.id);
              setMobileOpen(false);
            }}
            style={{ paddingLeft: `${12 + depth * 14}px` }}
            className={`block w-full rounded-lg pr-3 py-2 text-left text-xs transition ${
              current === item.id
                ? 'bg-rose-50 font-bold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                : 'font-medium text-slate-700 hover:bg-pearl-100 dark:text-slate-200 dark:hover:bg-charcoal-800'
            }`}
          >
            {item.label}
          </button>
        );
      }

      return (
        <div key={key}>
          <button
            type="button"
            onClick={() => setMobileExpanded((prev) => ({ ...prev, [key]: !prev[key] }))}
            style={{ paddingLeft: `${12 + depth * 14}px` }}
            className="flex w-full items-center justify-between rounded-lg pr-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-pearl-100 dark:text-slate-100 dark:hover:bg-charcoal-800"
          >
            <span>{item.label}</span>
            <ChevronDown size={13} className={`opacity-60 transition-transform ${expanded ? 'rotate-180' : ''}`} />
          </button>
          {expanded && <div className="space-y-0.5">{renderMobileItems(item.children!, depth + 1)}</div>}
        </div>
      );
    });

  return (
    <nav
      ref={navRef}
      className="no-print print:hidden relative z-40 shrink-0 border-b border-pearl-200/90 bg-white/95 px-3 sm:px-4 lg:px-6 dark:border-charcoal-700/80 dark:bg-charcoal-900/95"
    >
      {/* Axxess-style left-aligned compact navigation bar */}
      <div className="hidden min-h-10 items-center justify-start gap-1 py-1 lg:flex">
        {groups.map((group) => {
          const isGroupActive = hasActiveChild(group, current);
          if (!group.children?.length) {
            return (
              <button
                key={group.id}
                type="button"
                onMouseEnter={() => closeAll()}
                onClick={() => {
                  onSelect(group.id);
                  closeAll();
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-charcoal-800 dark:hover:text-rose-300 ${
                  current === group.id
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                <span>{group.label}</span>
                {group.badge && (
                  <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[9px] font-black text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                    {group.badge}
                  </span>
                )}
              </button>
            );
          }

          const isOpen = openGroup === group.id;
          return (
            <div
              key={group.id}
              className="relative shrink-0"
              onMouseEnter={() => handleGroupEnter(group.id)}
              onMouseLeave={handleGroupLeave}
            >
              <button
                type="button"
                onClick={() => {
                  clearTimers();
                  if (isOpen) {
                    setOpenGroup(null);
                    setOpenPath([]);
                  } else {
                    setOpenGroup(group.id);
                    setOpenPath([]);
                  }
                }}
                aria-expanded={isOpen}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-charcoal-800 dark:hover:text-rose-300 ${
                  isOpen || isGroupActive
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                <span>{group.label}</span>
                {group.badge && (
                  <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[9px] font-black text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                    {group.badge}
                  </span>
                )}
                <ChevronDown
                  size={13}
                  className={`opacity-60 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {isOpen && (
                /* Invisible pt-1.5 bridge prevents mouseleave across vertical gap */
                <div
                  className="absolute left-0 top-full z-[60] pt-1.5 text-left"
                  onMouseEnter={clearTimers}
                >
                  <div className="min-w-[230px] rounded-xl border border-pearl-200 bg-white p-1.5 shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-850">
                    {renderDesktopFlyoutItems(group.children)}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Mobile Menu Toggle */}
      <div className="py-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((value) => !value)}
          aria-expanded={mobileOpen}
          className="inline-flex items-center gap-2 rounded-xl border border-pearl-200 bg-pearl-50 px-3 py-1.5 text-xs font-bold text-slate-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200"
        >
          {mobileOpen ? <X size={15} /> : <Menu size={15} />}
          Menu
        </button>
      </div>

      {mobileOpen && (
        <div className="max-h-[65vh] space-y-1.5 overflow-y-auto border-t border-pearl-200 py-2 dark:border-charcoal-700 lg:hidden">
          {groups.map((group) =>
            !group.children?.length ? (
              <button
                key={group.id}
                type="button"
                onClick={() => {
                  onSelect(group.id);
                  setMobileOpen(false);
                }}
                className={`block w-full rounded-lg px-3 py-2 text-left text-xs font-bold ${
                  current === group.id
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                {group.label}
                {group.badge && ` (${group.badge})`}
              </button>
            ) : (
              <section key={group.id} className="space-y-0.5">
                <h2 className="px-3 py-1 text-[11px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  {group.label}
                </h2>
                {renderMobileItems(group.children)}
              </section>
            )
          )}
        </div>
      )}
    </nav>
  );
};
