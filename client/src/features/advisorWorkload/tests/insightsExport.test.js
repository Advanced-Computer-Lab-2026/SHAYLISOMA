import assert from 'node:assert/strict';
import test from 'node:test';
import { strFromU8, unzipSync } from 'fflate';
import {
  businessValueWorkbook,
  managementWorkbook,
} from '../components/insightsManagementReport.js';
import { initialAssumptions } from '../components/businessValue.js';

const report = {
  generatedAt: '2026-12-08T12:00:00Z',
  period: { from: '2026-12-01', to: '2026-12-07', end: '2026-12-07T22:00:00Z', elapsedDays: 7 },
  filters: { advisorId: 'private-id', kind: 'GRADUATION_DRAFT', status: 'COMPLETED' },
  workforce: { eligible: 2, receivingCapacity: 20 },
  activity: { approved: 2, completed: 1, uniqueCases: 2, completionRate: 50 },
  coverageSummary: { requests: 1 },
  coverage: [
    {
      advisor: '=HYPERLINK("<private>")',
      requested: 10,
      authorized: 12,
      status: 'DELEGATED',
      executed: { points: 12, missingPoints: 0 },
      completed: { points: 6, missingPoints: 0 },
      student: 'protected student',
      draft: 'protected draft',
    },
  ],
  comparisons: [
    { id: 'private-id', name: '=HYPERLINK("<private>")', students: 5, utilization: 90 },
  ],
  trends: [{ day: '2026-12-07', approved: 2, completed: 1, points: 12, missingPoints: 0 }],
};

const parts = (bytes) =>
  Object.fromEntries(
    Object.entries(unzipSync(bytes)).map(([name, content]) => [name, strFromU8(content)]),
  );

test('creates seven Excel sheets with typed values, safe text, filters, frozen headers and activity chart', () => {
  const files = parts(managementWorkbook(report));
  for (const name of [
    'Executive Summary',
    'Workforce Health',
    'Delegation Performance',
    'Coverage Impact',
    'Advisor Comparison',
    'Activity Trends',
    'Metric Definitions',
  ]) {
    assert.ok(files['xl/workbook.xml'].includes('name="' + name + '"'));
  }
  const advisor = files['xl/worksheets/sheet5.xml'];
  assert.match(advisor, /r="A5" s="0" t="inlineStr".*?=HYPERLINK\(&quot;&lt;private&gt;&quot;\)/);
  assert.match(advisor, /r="B5" s="0"><v>5<\/v>/);
  assert.match(advisor, /r="F5" s="4"><v>0\.9<\/v>/);
  assert.match(advisor, /state="frozen"/);
  assert.match(advisor, /<autoFilter ref="A4:J5"\/>/);
  assert.match(files['xl/worksheets/sheet6.xml'], /<drawing r:id="rId1"\/>/);
  assert.match(files['xl/charts/chart1.xml'], /Approved.*Completed/);
  assert.doesNotMatch(
    Object.values(files).join(),
    /protected student|protected draft|private-id|<f>/,
  );
});

test('exports only the selected calculator mode and its assumptions separately from operations', () => {
  const state = initialAssumptions();
  assert.equal(state.actual.manual, '10');
  const actual = Object.values(parts(businessValueWorkbook(report, state))).join();
  assert.match(actual, /Actual Usage/);
  assert.match(actual, /Recorded Unique Cases Used/);
  assert.match(actual, /Minimum Monthly Cases to Cover Annual Costs/);
  assert.match(actual, /<v>94<\/v>/);
  assert.match(actual, /Break-even Definition/);
  assert.doesNotMatch(actual, /Expected Monthly Cases/);
  const projected = Object.values(
    parts(businessValueWorkbook(report, { ...state, mode: 'projected' })),
  ).join();
  assert.match(projected, /Projected University Usage/);
  assert.match(projected, /Expected Monthly Cases/);
  assert.match(projected, /<v>500<\/v>/);
  assert.match(projected, /<v>130000<\/v>/);
  assert.match(projected, /do not represent measured financial savings/);
  assert.doesNotMatch(projected, /Recorded Unique Cases Used|protected student/);
});
