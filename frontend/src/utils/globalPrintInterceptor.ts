import { printStructuredReport } from './printTemplate';

/**
 * Intercepts bare `window.print()` calls across list/report pages so they open
 * a clean, formatted report template (no navbar, sidebar, buttons, or overflow)
 * instead of dumping a raw browser screenshot of the entire app UI.
 *
 * Pages that already open their own dedicated print window (e.g. Print Queue,
 * Medication Profile) bypass this automatically because they call `win.print()`
 * on the popup window rather than `window.print()`.
 */
export function installGlobalPrintInterceptor() {
  if (typeof window === 'undefined') return;
  const w = window as any;
  if (w.__careOrbitPrintInstalled) return;
  w.__careOrbitPrintInstalled = true;

  const nativePrint = window.print.bind(window);

  window.print = () => {
    try {
      // If a printable calendar / custom print-only layout exists on the page, keep native print
      const hasCustomPrintView = Boolean(
        document.querySelector('.employee-calendar-print-only, .homecare-print-sheet, [data-native-print="true"]')
      );
      if (hasCustomPrintView) {
        nativePrint();
        return;
      }

      // If an open modal contains a table or clear form, scope extraction to that modal
      const openModal = Array.from(document.querySelectorAll<HTMLElement>('.fixed.inset-0')).find((el) => {
        const style = window.getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden' && el.offsetHeight > 120;
      });
      const root: ParentNode = openModal || document.querySelector('main') || document.body;

      // Find the largest visible data table
      const tables = Array.from(root.querySelectorAll('table')).filter((t) => {
        const style = window.getComputedStyle(t);
        return style.display !== 'none' && t.querySelectorAll('tr').length >= 1;
      });
      const mainTable = tables.sort((a, b) => b.querySelectorAll('tr').length - a.querySelectorAll('tr').length)[0];

      if (!mainTable) {
        nativePrint();
        return;
      }

      const headingEl = root.querySelector('h1, h2, h3') as HTMLElement | null;
      const title = (headingEl?.innerText || document.title || 'CareOrbit Report').replace(/\s+/g, ' ').trim();

      // Determine header columns and drop empty/checkbox/action columns
      const rawHeaders = Array.from(mainTable.querySelectorAll('thead th')).map((th) =>
        (th as HTMLElement).innerText.replace(/[▲▼↑↓]/g, '').replace(/\s+/g, ' ').trim()
      );
      const keepIndices: number[] = [];
      const headers: string[] = [];

      rawHeaders.forEach((h, idx) => {
        const lower = h.toLowerCase();
        if (!h || lower === 'actions' || lower === 'action' || lower === 'print' || lower === 'select') return;
        keepIndices.push(idx);
        headers.push(h);
      });

      if (headers.length === 0) {
        nativePrint();
        return;
      }

      const rows: string[][] = [];
      Array.from(mainTable.querySelectorAll('tbody tr')).forEach((tr) => {
        const cells = Array.from(tr.querySelectorAll('td'));
        if (cells.length === 0) return;
        // Skip full-width group headers / empty states with colspan
        if (cells.length === 1 && cells[0].hasAttribute('colspan')) return;
        const row = keepIndices.map((idx) => {
          const cell = cells[idx];
          if (!cell) return '—';
          return (cell as HTMLElement).innerText.replace(/\s+/g, ' ').trim() || '—';
        });
        if (row.some((v) => v && v !== '—')) rows.push(row);
      });

      const opened = printStructuredReport({
        title,
        subtitle: `${rows.length} record${rows.length === 1 ? '' : 's'} exported`,
        agencyName: 'CareOrbit Healthcare',
        headers,
        rows,
        orientation: headers.length > 6 ? 'landscape' : 'portrait',
      });

      if (!opened) nativePrint();
    } catch {
      nativePrint();
    }
  };
}
