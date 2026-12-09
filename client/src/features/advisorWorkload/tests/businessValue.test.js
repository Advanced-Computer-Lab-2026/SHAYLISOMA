import assert from 'node:assert/strict';
import test from 'node:test';
import { insightsCsv } from '../components/insightsReport.js';
import {
  breakEvenMonthlyCases,
  costRecoveryReason,
  estimateBusinessValue,
  initialAssumptions,
  changeAssumptions,
  parseAssumptions,
  projectBusinessValue,
} from '../components/businessValue.js';

const assumptions = { manual: 30, assisted: 10, hourly: 150, license: 1000, operating: 500 };
test('values unique cases and extrapolates the stated reporting period', () => {
  const result = estimateBusinessValue(assumptions, 30, 30);
  assert.equal(result.hours, 10);
  assert.equal(result.value, 1500);
  assert.equal(result.annualValue, 18250);
  assert.equal(result.net, 16750);
  assert.equal(result.roi, (16750 * 100) / 1500);
  assert.equal(result.paybackMonths, (1500 * 12) / 18250);
});
test('handles incomplete periods, no activity, zero cost, negative and invalid assumptions', () => {
  assert.equal(estimateBusinessValue(assumptions, 30, 0.3).annualValue, null);
  assert.equal(estimateBusinessValue(assumptions, 0, 30).hours, 0);
  assert.equal(estimateBusinessValue(assumptions, 0, 30).paybackMonths, null);
  assert.equal(
    estimateBusinessValue({ ...assumptions, license: 0, operating: 0 }, 30, 30).roi,
    null,
  );
  assert.equal(estimateBusinessValue({ ...assumptions, assisted: 35 }, 12, 30).hours, -1);
  assert.equal(estimateBusinessValue({ ...assumptions, hourly: -10 }, 30, 30), null);
});
test('exports matching period, filters, metrics and limitations with spreadsheet-safe cells', () => {
  const report = {
    period: { from: '2026-12-01', to: '2026-12-07', end: '2026-12-07T22:00:00Z' },
    generatedAt: '2026-12-08T12:00:00Z',
    filters: { advisorId: 'private-id', kind: 'GRADUATION_DRAFT', status: 'COMPLETED' },
    workforce: { actionableCases: 11 },
    activity: { redistributed: { points: 12, missingPoints: 0 } },
    coverageSummary: { requests: 1 },
    coverage: [
      {
        advisor: '=2+2',
        requested: 10,
        authorized: 12,
        executed: { points: 12, missingPoints: 0 },
        completed: { points: 6, missingPoints: 0 },
        status: 'DELEGATED',
        student: 'protected student',
      },
    ],
    comparisons: [{ name: '=2+2', cases: 2 }],
    trends: [{ day: '2026-12-07', approved: 2, completed: 1, points: 12, missingPoints: 0 }],
  };
  const csv = insightsCsv(report);
  for (const text of [
    '2026-12-01',
    'GRADUATION_DRAFT',
    'COMPLETED',
    'redistributed / points',
    'Historical limitations',
  ])
    assert.ok(csv.includes(text));
  assert.ok(csv.includes("'=2+2"));
  assert.ok(csv.includes('"2026-12-07","2","1","12","0"'));
  assert.doesNotMatch(csv, /private-id|protected student/);
});

test('projects monthly university volume with illustrative assumptions', () => {
  const projection = projectBusinessValue(parseAssumptions(initialAssumptions().projected));
  assert.ok(Math.abs(projection.hours - 200 / 3) < 1e-9);
  assert.equal(projection.annualHours, 800);
  assert.equal(projection.annualValue, 160000);
  assert.equal(projection.net, 130000);
  assert.equal(projection.roi, (130000 * 100) / 30000);
  assert.equal(projection.paybackMonths, 2.25);
  assert.equal(projection.reduction, 80);
});

test('edits and resets the selected calculator mode independently', () => {
  let state = changeAssumptions(initialAssumptions(), {
    type: 'edit',
    field: 'manual',
    value: '15',
  });
  state = changeAssumptions(state, { type: 'switch', mode: 'projected' });
  state = changeAssumptions(state, { type: 'edit', field: 'monthlyCases', value: '50' });
  assert.equal(projectBusinessValue(parseAssumptions(state.projected)).annualHours, 80);
  state = changeAssumptions(state, { type: 'reset' });
  assert.equal(state.projected.monthlyCases, '500');
  assert.equal(state.actual.manual, '15');
});

test('handles zero costs, invalid volume, and negative projected estimates', () => {
  const assumptions = parseAssumptions(initialAssumptions().projected);
  assert.equal(projectBusinessValue({ ...assumptions, monthlyCases: 0 }).annualHours, 0);
  assert.equal(projectBusinessValue({ ...assumptions, license: 0 }).roi, null);
  assert.equal(projectBusinessValue({ ...assumptions, monthlyCases: 1.1 }), null);
  assert.equal(projectBusinessValue({ ...assumptions, monthlyCases: -1 }), null);
  assert.equal(projectBusinessValue({ ...assumptions, monthlyCases: 1 }).paybackMonths, null);
  assert.ok(projectBusinessValue({ ...assumptions, assisted: 20 }).annualValue < 0);
});

test('rounds the monthly break-even volume up and explains impossible or zero cost scenarios', () => {
  const input = parseAssumptions(initialAssumptions().actual);
  assert.deepEqual(breakEvenMonthlyCases(input), { value: 94, note: null });
  assert.equal(breakEvenMonthlyCases({ ...input, license: 32000 }).value, 100);
  assert.deepEqual(breakEvenMonthlyCases({ ...input, license: 0 }), {
    value: 0,
    note: 'No cost to recover',
  });
  assert.equal(breakEvenMonthlyCases({ ...input, manual: 1 }).note, 'No positive time savings');
  assert.equal(breakEvenMonthlyCases({ ...input, hourly: 0 }).value, null);
  assert.equal(
    breakEvenMonthlyCases({ ...input, license: NaN }).note,
    'Invalid or incomplete assumptions',
  );
});

test('distinguishes unrecovered costs from insufficient evidence and invalid assumptions', () => {
  const input = parseAssumptions(initialAssumptions().actual);
  const reason = (cases, days, overrides = {}) => {
    const selected = { ...input, ...overrides };
    return costRecoveryReason(estimateBusinessValue(selected, cases, days), selected);
  };
  assert.equal(reason(10, 0.5), 'Insufficient reporting period');
  assert.equal(reason(0, 30), 'No positive time savings');
  assert.equal(reason(100, 30, { manual: 1 }), 'No positive time savings');
  assert.equal(reason(10, 30), 'Not recovered within one year');
  assert.equal(reason(10, 30, { license: 0 }), 'No cost to recover');
  assert.equal(reason(10, 30, { license: NaN }), 'Invalid or incomplete assumptions');
  assert.equal(reason(500, 30), null);
});
