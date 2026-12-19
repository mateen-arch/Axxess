// Global table pagination: automatically attaches a pagination bar to every
// data table across Central, Connect, Home Health, and Home Care when rows > pageSize.
const DEFAULT_PAGE_SIZE = 10;

interface TablePaginationState {
  page: number;
  pageSize: number;
}

const tableStates = new WeakMap<HTMLTableElement, TablePaginationState>();

function applyPaginationToTable(table: HTMLTableElement) {
  if (table.dataset.noPagination === 'true') return;
  const tbody = table.tBodies[0];
  if (!tbody) return;

  const rows = Array.from(tbody.rows);
  const total = rows.length;
  const state = tableStates.get(table) || { page: 1, pageSize: DEFAULT_PAGE_SIZE };
  tableStates.set(table, state);

  const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
  if (state.page > totalPages) state.page = totalPages;

  const start = (state.page - 1) * state.pageSize;
  const end = start + state.pageSize;

  rows.forEach((row, idx) => {
    const shouldHide = total > state.pageSize && (idx < start || idx >= end);
    if (shouldHide) {
      row.style.display = 'none';
      row.dataset.paginatedHidden = 'true';
    } else if (row.dataset.paginatedHidden === 'true') {
      row.style.display = '';
      delete row.dataset.paginatedHidden;
    }
  });

  // Find or create pagination bar right after the table's scroll wrapper or table
  const host = table.parentElement;
  if (!host) return;
  let bar = host.nextElementSibling as HTMLElement | null;
  if (!bar || bar.dataset.globalPaginationBar !== 'true') {
    if (total <= state.pageSize) return;
    bar = document.createElement('div');
    bar.dataset.globalPaginationBar = 'true';
    bar.className =
      'flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-white dark:bg-charcoal-900 border-t border-slate-200 dark:border-charcoal-700 text-xs text-slate-600 dark:text-slate-300 no-print print:hidden';
    host.insertAdjacentElement('afterend', bar);
  }

  if (total <= state.pageSize) {
    bar.style.display = 'none';
    return;
  }
  bar.style.display = 'flex';

  const showingFrom = total === 0 ? 0 : start + 1;
  const showingTo = Math.min(end, total);

  bar.innerHTML = `
    <div class="flex items-center gap-2">
      <span>Showing <strong>${showingFrom}–${showingTo}</strong> of <strong>${total}</strong></span>
      <select data-pg-size class="px-1.5 py-0.5 border border-slate-300 dark:border-charcoal-700 rounded bg-white dark:bg-charcoal-800 text-xs">
        <option value="10" ${state.pageSize === 10 ? 'selected' : ''}>10 / page</option>
        <option value="25" ${state.pageSize === 25 ? 'selected' : ''}>25 / page</option>
        <option value="50" ${state.pageSize === 50 ? 'selected' : ''}>50 / page</option>
      </select>
    </div>
    <div class="flex items-center gap-1.5">
      <button type="button" data-pg-prev ${state.page <= 1 ? 'disabled' : ''} class="px-2.5 py-1 rounded border border-slate-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 hover:bg-slate-50 disabled:opacity-40">Prev</button>
      <span class="px-2 font-medium">Page ${state.page} of ${totalPages}</span>
      <button type="button" data-pg-next ${state.page >= totalPages ? 'disabled' : ''} class="px-2.5 py-1 rounded border border-slate-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 hover:bg-slate-50 disabled:opacity-40">Next</button>
    </div>
  `;

  bar.querySelector('[data-pg-prev]')?.addEventListener('click', () => {
    if (state.page > 1) {
      state.page -= 1;
      applyPaginationToTable(table);
    }
  });
  bar.querySelector('[data-pg-next]')?.addEventListener('click', () => {
    if (state.page < totalPages) {
      state.page += 1;
      applyPaginationToTable(table);
    }
  });
  bar.querySelector('[data-pg-size]')?.addEventListener('change', (e) => {
    const val = Number((e.target as HTMLSelectElement).value) || DEFAULT_PAGE_SIZE;
    state.pageSize = val;
    state.page = 1;
    applyPaginationToTable(table);
  });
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

  const observer = new MutationObserver(scheduleScan);
  observer.observe(document.body, { childList: true, subtree: true });
  scheduleScan();
}
