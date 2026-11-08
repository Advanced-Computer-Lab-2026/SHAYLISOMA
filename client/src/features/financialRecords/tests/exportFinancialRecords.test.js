import assert from 'node:assert/strict';
import test from 'node:test';
import {
  collectFinancialRecords,
  financialRecordsCsv,
  downloadFinancialRecords,
} from '../exportFinancialRecords.js';
import { labelFor } from '../../../constants/labels.js';
const row = (n, kind = 'PAYMENT') => ({
  _id: String(n),
  kind,
  student: { _id: 'student-mongo', fullName: 'Test Student', studentId: '64-12001' },
  request: 'request-' + n,
  amount: 1234.5,
  currency: 'EGP',
  settlementOption: kind === 'PAYMENT' ? 'PAY_NOW' : 'NEXT_INSTALLMENT',
  status: kind === 'PAYMENT' ? 'PAID' : 'OUTSTANDING',
  method: kind === 'PAYMENT' ? 'STRIPE' : null,
  reference: 'reference-' + n,
  recordReference: 'record-' + n,
  relevantAt: '2026-11-08T21:59:59Z',
  dateKind: 'PAYMENT_DATE',
  checkoutUrl: 'PRIVATE-CHECKOUT',
  events: [{ providerEventId: 'PRIVATE-PROVIDER' }],
});
const response = (data, total = data.length, page = 1) => ({
  data,
  meta: { total, page, limit: 20 },
});
const formatters = { labelFor, formatDateTime: (value) => (value ? 'Cairo:' + value : '') };

test('REQ-127 exports ALL matching pages in server order with frozen whitelisted criteria', async () => {
  const source = Array.from({ length: 43 }, (_, i) =>
    row(i, i % 2 ? 'PAYMENT' : 'DEFERRED_CHARGE'),
  );
  const before = structuredClone(source);
  const filters = {
    search: ' PAY- ',
    status: 'PAID',
    settlementOption: 'PAY_NOW',
    fromDate: '2026-11-01',
    toDate: '2026-11-08',
    student: 'forged',
  };
  const calls = [];
  const result = await collectFinancialRecords(filters, async (page, criteria) => {
    calls.push({ page, criteria: { ...criteria } });
    filters.status = 'FAILED';
    criteria.search = 'mutated by adapter';
    return response(source.slice((page - 1) * 20, page * 20), 43, page);
  });
  assert.deepEqual(result, before);
  assert.deepEqual(source, before);
  assert.deepEqual(
    calls.map((c) => c.page),
    [1, 2, 3],
  );
  for (const call of calls)
    assert.deepEqual(call.criteria, {
      search: 'PAY-',
      status: 'PAID',
      settlementOption: 'PAY_NOW',
      fromDate: '2026-11-01',
      toDate: '2026-11-08',
    });
});
test('REQ-127 cleared filters use original staff list and empty results terminate once', async () => {
  let calls = 0;
  const result = await collectFinancialRecords(
    { search: ' ', status: '' },
    async (page, criteria) => {
      calls++;
      assert.equal(page, 1);
      assert.deepEqual(criteria, {});
      return response([]);
    },
  );
  assert.deepEqual(result, []);
  assert.equal(calls, 1);
});
test('REQ-127 rejects a failed later page rather than returning partial financial data', async () => {
  let calls = 0;
  await assert.rejects(
    collectFinancialRecords({}, async () => {
      if (++calls === 2) throw new Error('Session expired');
      return response(
        Array.from({ length: 20 }, (_, i) => row(i)),
        21,
      );
    }),
    /Session expired/,
  );
});
for (const [name, modify] of [
  [
    'missing meta',
    (r) => {
      delete r.meta;
    },
  ],
  [
    'nonarray rows',
    (r) => {
      r.data = null;
    },
  ],
  [
    'negative total',
    (r) => {
      r.meta.total = -1;
    },
  ],
  [
    'fractional total',
    (r) => {
      r.meta.total = 1.5;
    },
  ],
  [
    'incorrect page',
    (r) => {
      r.meta.page = 2;
    },
  ],
  [
    'incorrect limit',
    (r) => {
      r.meta.limit = 100;
    },
  ],
  [
    'truncated page',
    (r) => {
      r.meta.total = 2;
    },
  ],
  [
    'missing identity',
    (r) => {
      delete r.data[0]._id;
    },
  ],
  [
    'unknown source',
    (r) => {
      r.data[0].kind = 'UNKNOWN';
    },
  ],
])
  test('REQ-127 rejects malformed result: ' + name, async () => {
    const r = response([row(1)]);
    modify(r);
    await assert.rejects(
      collectFinancialRecords({}, async () => r),
      /Refresh/,
    );
  });
test('REQ-127 detects total changes and duplicate records across pages', async () => {
  for (const changedTotal of [true, false]) {
    await assert.rejects(
      collectFinancialRecords({}, async (page) => {
        if (page === 1)
          return response(
            Array.from({ length: 20 }, (_, i) => row(i)),
            21,
          );
        return response([row(0)], changedTotal ? 22 : 21, 2);
      }),
      /changed/,
    );
  }
});
test('REQ-127 empty later page cannot loop forever or silently truncate', async () => {
  let calls = 0;
  await assert.rejects(
    collectFinancialRecords({}, async (page) => {
      calls++;
      return response(page === 1 ? Array.from({ length: 20 }, (_, i) => row(i)) : [], 21, page);
    }),
    /incomplete/,
  );
  assert.equal(calls, 2);
});
test('REQ-127 equal IDs from different financial sources remain separate', async () => {
  const result = await collectFinancialRecords({}, async () =>
    response([row(1), row(1, 'DEFERRED_CHARGE')]),
  );
  assert.equal(result.length, 2);
});
test('REQ-127 CSV includes only displayed authoritative columns, distinct status/option and Cairo formatter', () => {
  const source = [row(1), row(2, 'DEFERRED_CHARGE')];
  const before = structuredClone(source);
  const csv = financialRecordsCsv(source, formatters);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.equal(csv.split('\r\n').length, 3);
  assert.ok(csv.includes('"1234.5","EGP"'));
  assert.ok(csv.includes(labelFor('OUTSTANDING')));
  assert.ok(csv.includes(labelFor('NEXT_INSTALLMENT')));
  assert.ok(csv.includes('Cairo:2026-11-08T21:59:59Z'));
  assert.ok(!csv.includes('PRIVATE'));
  assert.ok(!csv.includes('providerEventId'));
  assert.deepEqual(source, before);
});
test('REQ-127 CSV quotes commas/double quotes, flattens newlines and blocks formula prefixes', () => {
  for (const text of ['=SUM(1,2)', '+cmd', '-cmd', '@cmd', ' \t=cmd', '\t@cmd']) {
    const r = row(1);
    r.student.fullName = text;
    assert.ok(financialRecordsCsv([r], formatters).includes('"\'' + text + '"'));
  }
  const r = row(1);
  r.student.fullName = 'Name, "Quoted"\nNext';
  const csv = financialRecordsCsv([r], formatters);
  assert.ok(csv.includes('"Name, ""Quoted"" Next"'));
  assert.equal(csv.split('\r\n').length, 2);
});
test('REQ-127 CSV preserves missing student fallback, missing dates and all attempt statuses', () => {
  const rows = ['PAID', 'FAILED', 'CANCELLED', 'PENDING', 'PAID_ACTIVATION_PENDING'].map(
    (status, i) => ({ ...row(i), status, relevantAt: null, student: { _id: 'original-owner' } }),
  );
  const csv = financialRecordsCsv(rows, formatters);
  for (const r of rows) assert.ok(csv.includes(labelFor(r.status)));
  assert.ok(csv.includes('Unavailable student'));
  assert.ok(csv.includes('original-owner'));
});
test('REQ-127 repeated exports do not create records or change source values', async () => {
  const source = [row(1)];
  const before = structuredClone(source);
  const list = async () => response(source);
  assert.deepEqual(
    await collectFinancialRecords({}, list),
    await collectFinancialRecords({}, list),
  );
  assert.deepEqual(source, before);
});
test('REQ-127 download creates UTF-8 CSV and cleans up the anchor/object URL', async (t) => {
  let blob;
  let clicked = false;
  let removed = false;
  let revoked;
  t.mock.method(URL, 'createObjectURL', (value) => {
    blob = value;
    return 'blob:test';
  });
  t.mock.method(URL, 'revokeObjectURL', (value) => {
    revoked = value;
  });
  const anchor = {
    click() {
      clicked = true;
    },
    remove() {
      removed = true;
    },
  };
  const oldDocument = globalThis.document;
  const oldWindow = globalThis.window;
  globalThis.document = { createElement: () => anchor, body: { appendChild: () => {} } };
  globalThis.window = { setTimeout: (callback) => callback() };
  t.after(() => {
    if (oldDocument === undefined) delete globalThis.document;
    else globalThis.document = oldDocument;
    if (oldWindow === undefined) delete globalThis.window;
    else globalThis.window = oldWindow;
  });
  downloadFinancialRecords('test');
  assert.equal(blob.type, 'text/csv;charset=utf-8');
  assert.equal(await blob.text(), 'test');
  assert.equal(anchor.download, 'extra-hours-financial-records.csv');
  assert.equal(clicked, true);
  assert.equal(removed, true);
  assert.equal(revoked, 'blob:test');
});
