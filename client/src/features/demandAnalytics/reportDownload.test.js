import assert from 'node:assert/strict';
import test from 'node:test';
import { reportCriteria } from './reportDownload.js';

test('report and export preserve dashboard filters and the same normalized search and sort', () => {
  const filters = Object.freeze({ term: 'future', major: 'CS', component: 'LAB', semester: '5' });
  assert.deepEqual(reportCriteria(filters, '  CSEN 501 ', 'shortage', 'desc'), {
    ...filters,
    search: 'CSEN 501',
    sort: 'shortage',
    direction: 'desc',
  });
  assert.equal('search' in reportCriteria(filters, ' ', 'course', 'asc'), false);
});
