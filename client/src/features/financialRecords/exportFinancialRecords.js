import { staffFinancialParams } from './staffQuery.js';

// REQ-127: reuse the authorized staff list. Freeze criteria; never export just the visible page.
export async function collectFinancialRecords(filters, listPage) {
  const criteria = staffFinancialParams(1, filters);
  delete criteria.page;
  delete criteria.limit;
  const rows = [];
  const seen = new Set();
  let total;
  let page = 1;
  do {
    const response = await listPage(page, { ...criteria });
    const meta = response?.meta;
    if (
      !Array.isArray(response?.data) ||
      !Number.isSafeInteger(meta?.total) ||
      meta.total < 0 ||
      meta.page !== page ||
      meta.limit !== 20 ||
      (total !== undefined && meta.total !== total)
    ) {
      throw new Error('Financial results changed or could not be read. Refresh and export again.');
    }
    total = meta.total;
    if (response.data.length !== Math.min(20, total - rows.length))
      throw new Error('The financial export is incomplete. Refresh and export again.');
    for (const row of response.data) {
      if (!row?._id || !['PAYMENT', 'DEFERRED_CHARGE'].includes(row.kind))
        throw new Error('A financial record could not be identified. Refresh and export again.');
      const key = row.kind + ':' + row._id;
      if (seen.has(key))
        throw new Error('Financial results changed during export. Refresh and export again.');
      seen.add(key);
      rows.push(row);
    }
    page += 1;
  } while (rows.length < total);
  return rows;
}

export function csvCell(value) {
  let safe = String(value ?? '').replace(/[\r\n]+/g, ' ');
  // Quoting alone does not prevent spreadsheet formulas, including whitespace-prefixed ones.
  const first = [...safe].find((character) => character.trim() && character.charCodeAt(0) > 31);
  if (first && '=+-@'.includes(first)) safe = "'" + safe;
  return '"' + safe.replaceAll('"', '""') + '"';
}

// REQ-127: only existing public list columns; no details, secrets or activation payloads.
export function financialRecordsCsv(rows, { labelFor, formatDateTime }) {
  const columns = [
    ['Student', (r) => r.student.fullName ?? 'Unavailable student'],
    ['Student ID', (r) => r.student.studentId ?? r.student._id],
    ['Record type', (r) => labelFor(r.kind)],
    [
      'Payment method',
      (r) => (r.method === 'STRIPE' ? 'Stripe Test Mode' : r.method ? labelFor(r.method) : ''),
    ],
    ['Extra-hours request', (r) => r.request],
    ['Amount', (r) => r.amount],
    ['Currency', (r) => r.currency],
    ['Settlement option', (r) => labelFor(r.settlementOption)],
    ['Transaction / charge reference', (r) => r.reference],
    ['Record reference', (r) => r.recordReference],
    ['Date (Cairo)', (r) => formatDateTime(r.relevantAt)],
    ['Date type', (r) => labelFor(r.dateKind)],
    ['Current status', (r) => labelFor(r.status)],
  ];
  return (
    '﻿' +
    [
      columns.map(([header]) => csvCell(header)).join(','),
      ...rows.map((row) => columns.map(([, value]) => csvCell(value(row))).join(',')),
    ].join('\r\n')
  );
}

export function downloadFinancialRecords(csv, filename = 'extra-hours-financial-records.csv') {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  try {
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
