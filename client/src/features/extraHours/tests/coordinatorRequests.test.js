import assert from 'node:assert/strict';
import test from 'node:test';
import { listCoordinatorRequests } from '../coordinatorRequests.js';
import {
  canRecordDecision,
  decisionNoteError,
} from '../../extraHoursReview/coordinatorDecision.js';

function apiFor(rows) {
  const calls = [];
  return {
    calls,
    listRequests: async (query) => {
      calls.push({ endpoint: 'search', query });
      const matches = rows.filter((row) =>
        row.student.studentProfile.studentId.includes(query.search.trim()),
      );
      return {
        data: matches.slice((query.page - 1) * query.limit, query.page * query.limit),
        meta: { page: query.page, limit: query.limit, total: matches.length },
      };
    },
    filterRequests: async (query) => {
      calls.push({ endpoint: 'filters', query });
      return { data: [], meta: { page: query.page, limit: query.limit, total: 0 } };
    },
  };
}
const row = (number, fields = {}) => ({
  _id: String(number),
  advisor: { _id: 'advisor-a' },
  decision: 'PENDING',
  settlementOption: null,
  settlementStatus: 'NOT_APPLICABLE',
  student: { studentProfile: { studentId: '55-9993' } },
  ...fields,
});
const rows = [
  row(1),
  row(2, { advisor: { _id: 'advisor-b' }, settlementOption: undefined }),
  row(3, { decision: 'APPROVED', settlementOption: 'PAY_NOW', settlementStatus: 'PAID' }),
  row(4, {
    advisor: { _id: 'advisor-b' },
    decision: 'APPROVED',
    settlementOption: 'NEXT_INSTALLMENT',
    settlementStatus: 'DEFERRED_TO_NEXT_INSTALLMENT',
  }),
  row(5, { student: { studentProfile: { studentId: '55-9994' } } }),
];

test('REQ-84/85 unfiltered/search-only list retains the original endpoint and server pagination', async () => {
  const api = apiFor(rows);
  const result = await listCoordinatorRequests({ search: '9993', page: 2, limit: 2 }, api);
  assert.deepEqual(api.calls, [
    { endpoint: 'search', query: { search: '9993', page: 2, limit: 2 } },
  ]);
  assert.deepEqual(
    result.data.map((record) => record._id),
    ['3', '4'],
  );
  assert.deepEqual(result.meta, { page: 2, limit: 2, total: 4 });
});

for (const [name, value] of [
  ['advisor', 'advisor-b'],
  ['decision', 'APPROVED'],
  ['settlementOption', 'PAY_NOW'],
  ['settlementStatus', 'PAID'],
]) {
  test(`REQ-86 ${name} alone uses the existing filter endpoint`, async () => {
    const api = apiFor(rows);
    await listCoordinatorRequests({ search: '', [name]: value, page: 2 }, api);
    assert.deepEqual(api.calls, [
      { endpoint: 'filters', query: { [name]: value, page: 2, limit: 20 } },
    ]);
  });
}
test('REQ-86 all four filters are passed together with pagination and no unsupported search parameter', async () => {
  const api = apiFor(rows);
  const filters = {
    advisor: 'advisor-a',
    decision: 'PENDING',
    settlementOption: 'UNSELECTED',
    settlementStatus: 'NOT_APPLICABLE',
  };
  await listCoordinatorRequests({ ...filters, search: '   ', page: 3, limit: 10 }, api);
  assert.deepEqual(api.calls, [{ endpoint: 'filters', query: { ...filters, page: 3, limit: 10 } }]);
});

for (const [filters, expected] of [
  [{ advisor: 'advisor-a' }, ['1', '3']],
  [{ decision: 'PENDING' }, ['1', '2']],
  [{ settlementOption: 'UNSELECTED' }, ['1', '2']],
  [{ settlementOption: 'PAY_NOW' }, ['3']],
  [{ settlementOption: 'NEXT_INSTALLMENT' }, ['4']],
  [{ settlementStatus: 'PAID' }, ['3']],
  [
    {
      advisor: 'advisor-b',
      decision: 'APPROVED',
      settlementOption: 'NEXT_INSTALLMENT',
      settlementStatus: 'DEFERRED_TO_NEXT_INSTALLMENT',
    },
    ['4'],
  ],
]) {
  test(`REQ-85/86 search combined with ${JSON.stringify(filters)}`, async () => {
    const api = apiFor(rows);
    const result = await listCoordinatorRequests({ search: '55-9993', ...filters }, api);
    assert.deepEqual(
      result.data.map((record) => record._id),
      expected,
    );
    assert.equal(result.meta.total, expected.length);
    assert.equal(api.calls[0].endpoint, 'search');
    assert.ok(
      api.calls.every((call) => Object.keys(call.query).sort().join(',') === 'limit,page,search'),
    );
  });
}
test('REQ-85/86 intersection reads all search pages before filtering and computes the right later-page total', async () => {
  const all = Array.from({ length: 235 }, (_, index) =>
    row(index, { decision: index < 150 ? 'PENDING' : 'APPROVED' }),
  );
  const api = apiFor(all);
  const result = await listCoordinatorRequests(
    { search: '9993', decision: 'APPROVED', page: 2 },
    api,
  );
  assert.deepEqual(
    api.calls.map((call) => call.query.page),
    [1, 2, 3],
  );
  assert.deepEqual(result.meta, { page: 2, limit: 20, total: 85 });
  assert.deepEqual(
    result.data.map((record) => record._id),
    Array.from({ length: 20 }, (_, index) => String(170 + index)),
  );
});
test('REQ-85/86 clearing search/filters restores original endpoint and results', async () => {
  const api = apiFor(rows);
  await listCoordinatorRequests({ search: '9993', decision: 'APPROVED' }, api);
  const result = await listCoordinatorRequests(
    { search: '', advisor: '', decision: '', settlementOption: '', settlementStatus: '', page: 1 },
    api,
  );
  assert.equal(api.calls.at(-1).endpoint, 'search');
  assert.equal(result.meta.total, 5);
});
test('REQ-85/86 empty intersection and out-of-range pages preserve matching totals', async () => {
  const api = apiFor(rows);
  const absent = await listCoordinatorRequests({ search: 'no-such-id', decision: 'APPROVED' }, api);
  assert.deepEqual(absent, { data: [], meta: { page: 1, limit: 20, total: 0 } });
  const page = await listCoordinatorRequests(
    { search: '9993', decision: 'APPROVED', page: 10 },
    api,
  );
  assert.deepEqual(page, { data: [], meta: { page: 10, limit: 20, total: 2 } });
});
test('REQ-86 combined filtering supports raw Advisor references as well as populated references', async () => {
  const api = apiFor([row(1, { advisor: 'advisor-a' }), row(2, { advisor: null })]);
  const result = await listCoordinatorRequests({ search: '9993', advisor: 'advisor-a' }, api);
  assert.deepEqual(
    result.data.map((record) => record._id),
    ['1'],
  );
});
test('REQ-85/86 a failing later page rejects instead of returning a misleading partial total', async () => {
  const api = apiFor(Array.from({ length: 110 }, (_, index) => row(index)));
  const list = api.listRequests;
  api.listRequests = async (query) => {
    if (query.page === 2) throw new Error('Read failed');
    return list(query);
  };
  await assert.rejects(
    listCoordinatorRequests({ search: '9993', decision: 'PENDING' }, api),
    /Read failed/,
  );
});
test('REQ-85/86 malformed responses are surfaced and an empty final page cannot loop forever', async () => {
  await assert.rejects(
    listCoordinatorRequests(
      { search: '9993', decision: 'PENDING' },
      { listRequests: async () => ({ data: [], meta: {} }) },
    ),
    /Reload/,
  );
  const api = { listRequests: async () => ({ data: [], meta: { total: 100 } }) };
  assert.equal(
    (await listCoordinatorRequests({ search: '9993', decision: 'PENDING' }, api)).meta.total,
    0,
  );
});

test('REQ-87 decision control is limited to pending unsettled requests', () => {
  assert.equal(canRecordDecision(row(1)), true);
  assert.equal(canRecordDecision(row(1, { settlementOption: undefined })), true);
  assert.equal(canRecordDecision(null), false);
  for (const decision of ['APPROVED', 'REJECTED', 'WITHDRAWN'])
    assert.equal(canRecordDecision(row(1, { decision })), false);
  for (const settlementOption of ['PAY_NOW', 'NEXT_INSTALLMENT'])
    assert.equal(canRecordDecision(row(1, { settlementOption })), false);
  assert.equal(canRecordDecision(row(1, { settlementStatus: 'PAID' })), false);
});
test('REQ-87 response-note validation preserves required trimmed length and 2000-character boundary', () => {
  assert.ok(decisionNoteError(''));
  assert.ok(decisionNoteError('   '));
  assert.equal(decisionNoteError('  Approved after review  '), '');
  assert.equal(decisionNoteError('x'.repeat(2000)), '');
  assert.ok(decisionNoteError('x'.repeat(2001)));
});
