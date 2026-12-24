// Global table pagination: automatically attaches a pagination bar to every
// data table across Central, Connect, Home Health, and Home Care when rows > 10.
const DEFAULT_PAGE_SIZE = 10;

interface TablePaginationState {
  page: number;
  pageSize: number;
  userChangedSize: boolean;
}

const tableStates = new WeakMap<HTMLTableElement, TablePaginationState>();

function applyPaginationToTable(table: HTMLTableElement) {
  if (table.dataset.noPagination === 'true') return;
  const tbody = table.tBodies[0];
  if (!tbody) return;

  const rows = Array.from(tbody.rows);
  const total = rows.length;
  const state = tableStates.get(table) || { page: 1, pageSize: DEFAULT_PAGE_SIZE, userChangedSize: false };
  tableStates.set(table, state);

  const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
  if (state.page > totalPages) state.page = totalPages;
  if (state.page < 1) state.page = 1;

  const start = (state.page - 1) * state.pageSize;
  const end = start + state.pageSize;

  rows.forEach((row, idx) => {
    const shouldHide = total > state.pageSize && (idx < start || idx >= end);
    if (shouldHide) {
      if (row.style.display !== 'none') row.style.display = 'none';
      row.dataset.paginatedHidden = 'true';
    } else if (row.dataset.paginatedHidden === 'true') {
      row.style.display = '';
      delete row.dataset.paginatedHidden;
    }
  });

  const host = table.parentElement;
  if (!host) return;

  let bar = host.nextElementSibling as HTMLElement | null;
  const shouldShowBar = total > DEFAULT_PAGE_SIZE || (state.userChangedSize && total > 0);

  if (!bar || bar.dataset.globalPaginationBar !== 'true') {
    if (!shouldShowBar) return;
    bar = document.createElement('div');
    bar.dataset.globalPaginationBar = 'true';
    bar.className =
      'flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-white dark:bg-charcoal-900 border-t border-slate-200 dark:border-charcoal-700 text-xs text-slate-600 dark:text-slate-300 no-print print:hidden';

    // Attach event handlers ONCE using delegation so DOM nodes never lose clicks
    bar.addEventListener('click', (e) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const prevBtn = target.closest('[data-pg-prev]');
      const nextBtn = target.closest('[data-pg-next]');
      const curState = tableStates.get(table);
      if (!curState) return;
      const curTotal = table.tBodies[0]?.rows.length || 0;
      const curTotalPages = Math.max(1, Math.ceil(curTotal / curState.pageSize));
      if (prevBtn && curState.page > 1) {
        curState.page -= 1;
        applyPaginationToTable(table);
      } else if (nextBtn && curState.page < curTotalPages) {
        curState.page += 1;
        applyPaginationToTable(table);
      }
    });

    bar.addEventListener('change', (e) => {
      const target = e.target as HTMLSelectElement | null;
      if (!target || !target.matches('[data-pg-size]')) return;
      const curState = tableStates.get(table);
      if (!curState) return;
      curState.pageSize = Number(target.value) || DEFAULT_PAGE_SIZE;
      curState.page = 1;
      curState.userChangedSize = true;
      applyPaginationToTable(table);
    });

    host.insertAdjacentElement('afterend', bar);
  }

  if (!shouldShowBar) {
    if (bar.style.display !== 'none') bar.style.display = 'none';
    return;
  }
  if (bar.style.display !== 'flex') bar.style.display = 'flex';

  // Only rebuild innerHTML when signature actually changes — prevents killing open <select> dropdowns & clicks!
  const sig = `${total}|${state.page}|${state.pageSize}`;
  if (bar.dataset.sig === sig) return;
  bar.dataset.sig = sig;

  const showingFrom = total === 0 ? 0 : start + 1;
  const showingTo = Math.min(end, total);

  bar.innerHTML = `
    <div class="flex items-center gap-2">
      <span>Showing <strong>${showingFrom}–${showingTo}</strong> of <strong>${total}</strong></span>
      <select data-pg-size class="px-1.5 py-0.5 border border-slate-300 dark:border-charcoal-700 rounded bg-white dark:bg-charcoal-800 text-xs cursor-pointer">
        <option value="10" ${state.pageSize === 10 ? 'selected' : ''}>10 / page</option>
        <option value="25" ${state.pageSize === 25 ? 'selected' : ''}>25 / page</option>
        <option value="50" ${state.pageSize === 50 ? 'selected' : ''}>50 / page</option>
      </select>
    </div>
    <div class="flex items-center gap-1.5">
      <button type="button" data-pg-prev ${state.page <= 1 ? 'disabled' : ''} class="px-2.5 py-1 rounded border border-slate-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer">Prev</button>
      <span class="px-2 font-medium">Page ${state.page} of ${totalPages}</span>
      <button type="button" data-pg-next ${state.page >= totalPages ? 'disabled' : ''} class="px-2.5 py-1 rounded border border-slate-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer">Next</button>
    </div>
  `;
}

export function initGlobalTablePagination() {
  if (typeof window === 'undefined' || (window as any).__globalTablePaginationInit) return;
  (window as any).__globalTablePaginationInit = true;

  let rafId = 0;
  const scan = () => {
    rafId = 0;
    document.querySelectorAll('table').forEach((t) => applyPaginationToTable(t as HTMLTableElement));
  };

  const scheduleScan = () => {
    if (!rafId) rafId = window.requestAnimationFrame(scan);
  };

  const observer = new MutationObserver((mutations) => {
    // Ignore mutations triggered inside our own pagination bars to prevent infinite rebuild loops
    const hasRelevant = mutations.some((m) => {
      const target = m.target as HTMLElement | null;
      if (target?.closest?.('[data-global-pagination-bar]')) return false;
      return true;
    });
    if (hasRelevant) scheduleScan();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  scheduleScan();
}
