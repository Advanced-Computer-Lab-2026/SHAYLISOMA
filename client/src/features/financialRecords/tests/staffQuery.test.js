import assert from 'node:assert/strict';
import test from 'node:test';
import { staffFinancialParams } from '../staffQuery.js';
// REQ-99/100: only approved search/filter keys cross the staff HTTP boundary.
test('REQ-99/100 client preserves combined criteria and discards owner/financial overrides', () => {
  assert.deepEqual(
    staffFinancialParams(3, {
      search: ' PAY-test ',
      status: 'PAID',
      settlementOption: 'PAY_NOW',
      fromDate: '2026-11-08',
      toDate: '2026-11-09',
      student: 'another-user',
      amount: '1',
      sort: '-amount',
    }),
    {
      page: 3,
      limit: 20,
      search: 'PAY-test',
      status: 'PAID',
      settlementOption: 'PAY_NOW',
      fromDate: '2026-11-08',
      toDate: '2026-11-09',
    },
  );
});
test('REQ-99/100 clearing all fields produces the original pagination-only staff request', () => {
  assert.deepEqual(
    staffFinancialParams(1, {
      search: '  ',
      status: '',
      settlementOption: '',
      fromDate: '',
      toDate: '',
    }),
    { page: 1, limit: 20 },
  );
});
