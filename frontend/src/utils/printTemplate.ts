export interface PrintTableOptions {
  title: string;
  subtitle?: string;
  agencyName?: string;
  headers: string[];
  rows: (string | number | null | undefined)[][];
  orientation?: 'portrait' | 'landscape';
}

export interface PrintFormField {
  label: string;
  value: string | number | null | undefined;
  fullWidth?: boolean;
}

export interface PrintFormOptions {
  title: string;
  subtitle?: string;
  agencyName?: string;
  fields: PrintFormField[];
  notesTitle?: string;
  notes?: string;
  signatureLabel?: string;
  signedBy?: string;
  signedDate?: string;
}

const esc = (v: any): string =>
  String(v ?? '—')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const openPrintWindow = (title: string, bodyHtml: string, orientation: 'portrait' | 'landscape' = 'portrait') => {
  const win = window.open('', '_blank', 'width=1024,height=780');
  if (!win) return false;
  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      font-family: Arial, Helvetica, sans-serif;
      color: #111827;
      font-size: 10px;
      line-height: 1.4;
      background: #fff;
    }
    .doc-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #9f1239;
      padding-bottom: 10px;
      margin-bottom: 14px;
    }
    .doc-agency {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #9f1239;
    }
    .doc-title {
      font-size: 16px;
      font-weight: 800;
      margin: 2px 0;
      color: #0f172a;
    }
    .doc-sub {
      font-size: 10px;
      color: #475569;
    }
    .doc-meta {
      text-align: right;
      font-size: 9px;
      color: #64748b;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      margin-top: 8px;
    }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; break-inside: avoid; }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 5px 6px;
      text-align: left;
      vertical-align: top;
      word-wrap: break-word;
      overflow-wrap: anywhere;
      font-size: 9px;
    }
    th {
      background: #f1f5f9;
      font-weight: 700;
      text-transform: uppercase;
      font-size: 8px;
      color: #334155;
    }
    tbody tr:nth-child(even) { background: #f8fafc; }
    .form-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
      margin-top: 10px;
    }
    .field {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 7px 10px;
      background: #f8fafc;
      break-inside: avoid;
    }
    .field.full { grid-column: span 2; }
    .field-label {
      font-size: 8px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #64748b;
      margin-bottom: 2px;
    }
    .field-value {
      font-size: 10.5px;
      font-weight: 600;
      color: #0f172a;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .notes-box {
      margin-top: 14px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 12px;
      min-height: 70px;
      break-inside: avoid;
    }
    .sig-row {
      margin-top: 22px;
      display: grid;
      grid-template-columns: 2fr 1fr;
      gap: 24px;
      font-size: 9.5px;
      break-inside: avoid;
    }
    .sig-line {
      border-bottom: 1px solid #334155;
      min-height: 22px;
      margin-bottom: 4px;
      font-weight: 700;
      padding-bottom: 2px;
    }
    .doc-footer {
      margin-top: 18px;
      padding-top: 6px;
      border-top: 1px solid #cbd5e1;
      display: flex;
      justify-content: space-between;
      font-size: 8.5px;
      color: #64748b;
    }
    @media print {
      body { padding: 0; }
      @page { size: letter ${orientation}; margin: 0.4in; }
    }
  </style>
</head>
<body>
  ${bodyHtml}
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 200);
    };
  </script>
</body>
</html>`);
  win.document.close();
  return true;
};

export const printStructuredReport = (opts: PrintTableOptions): boolean => {
  const now = new Date().toLocaleString();
  const orientation = opts.orientation || (opts.headers.length > 6 ? 'landscape' : 'portrait');
  const thead = `<tr>${opts.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>`;
  const tbody = opts.rows.length
    ? opts.rows
        .map((r) => `<tr>${r.map((cell) => `<td>${esc(cell ?? '—')}</td>`).join('')}</tr>`)
        .join('')
    : `<tr><td colspan="${opts.headers.length}" style="text-align:center;color:#64748b;padding:18px;">No records to display.</td></tr>`;

  const html = `
    <div class="doc-header">
      <div>
        <div class="doc-agency">${esc(opts.agencyName || 'CareOrbit Healthcare')}</div>
        <div class="doc-title">${esc(opts.title)}</div>
        ${opts.subtitle ? `<div class="doc-sub">${esc(opts.subtitle)}</div>` : ''}
      </div>
      <div class="doc-meta">
        <div>Printed: ${esc(now)}</div>
        <div>Total Records: ${opts.rows.length}</div>
      </div>
    </div>
    <table>
      <thead>${thead}</thead>
      <tbody>${tbody}</tbody>
    </table>
    <div class="doc-footer">
      <span>CareOrbit — Confidential Healthcare Record</span>
      <span>${esc(opts.title)}</span>
    </div>
  `;
  return openPrintWindow(opts.title, html, orientation);
};

export const printSingleRecordForm = (opts: PrintFormOptions): boolean => {
  const now = new Date().toLocaleString();
  const fieldsHtml = opts.fields
    .map(
      (f) => `
      <div class="field${f.fullWidth ? ' full' : ''}">
        <div class="field-label">${esc(f.label)}</div>
        <div class="field-value">${esc(f.value || '—')}</div>
      </div>`
    )
    .join('');

  const notesHtml = opts.notes
    ? `<div class="notes-box">
        <div class="field-label">${esc(opts.notesTitle || 'Notes / Details')}</div>
        <div class="field-value" style="margin-top:4px;font-weight:400;">${esc(opts.notes)}</div>
      </div>`
    : '';

  const sigHtml = `
    <div class="sig-row">
      <div>
        <div class="sig-line">${esc(opts.signedBy || '')}</div>
        <div>${esc(opts.signatureLabel || 'Clinician / Authorized Signature')}</div>
      </div>
      <div>
        <div class="sig-line">${esc(opts.signedDate || '')}</div>
        <div>Date</div>
      </div>
    </div>
  `;

  const html = `
    <div class="doc-header">
      <div>
        <div class="doc-agency">${esc(opts.agencyName || 'CareOrbit Healthcare')}</div>
        <div class="doc-title">${esc(opts.title)}</div>
        ${opts.subtitle ? `<div class="doc-sub">${esc(opts.subtitle)}</div>` : ''}
      </div>
      <div class="doc-meta">
        <div>Printed: ${esc(now)}</div>
      </div>
    </div>
    <div class="form-grid">${fieldsHtml}</div>
    ${notesHtml}
    ${sigHtml}
    <div class="doc-footer">
      <span>CareOrbit — Confidential Healthcare Record</span>
      <span>${esc(opts.title)}</span>
    </div>
  `;
  return openPrintWindow(opts.title, html, 'portrait');
};
