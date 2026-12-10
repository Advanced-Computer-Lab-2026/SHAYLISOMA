import assert from 'node:assert/strict';
import test from 'node:test';
import {
  activeComponentDemand,
  calculateComponentMetrics,
  summarizeDemand,
} from './demandAnalytics.service.js';

test('component pressure and seat shortage distinguish full, over-capacity and missing data', () => {
  const full = [{ capacity: 25, assignedCount: 25 }];
  assert.equal(calculateComponentMetrics(full, 0).pressure, 100);
  assert.equal(calculateComponentMetrics(full, 0).shortage, 0);
  assert.equal(calculateComponentMetrics(full, 5).pressure, 120);
  assert.equal(calculateComponentMetrics(full, 5).shortage, 5);
  assert.equal(calculateComponentMetrics(full, null).shortage, null);
  assert.equal(calculateComponentMetrics([], 3).pressure, null);
  assert.equal(calculateComponentMetrics([], 3).shortage, 3);
});

test('active demand is deduplicated and excludes held, stale, inactive, expired and other-term records', () => {
  const term = { _id: 'T', isCurrent: true, advisingDeadline: '2026-12-01' };
  const observation = (id, extra = {}) => ({
    student: { _id: id, isActive: true, role: 'STUDENT' },
    term: 'T',
    offering: 'O',
    component: 'LAB',
    source: 'TEMPLATE',
    scheduleVersion: 0,
    ...extra,
  });
  const active = observation('active');
  const observations = [
    active,
    active,
    observation('held', { scheduleVersion: 1 }),
    observation('stale', { scheduleVersion: 1 }),
    observation('expired', { source: 'ADVISING', scheduleVersion: 1 }),
    observation('different term', { term: 'X' }),
    observation('inactive', { student: { _id: 'off', role: 'STUDENT', isActive: false } }),
  ];
  const schedules = [
    { student: 'held', version: 1, source: 'TEMPLATE', items: [{ slots: ['slot'] }] },
    { student: 'expired', version: 1, source: 'ADVISING', items: [] },
  ];
  const result = activeComponentDemand(
    observations,
    schedules,
    [{ _id: 'slot', offering: 'O', type: 'LAB' }],
    term,
    new Date('2026-12-08'),
  );
  assert.deepEqual([...result.get('O:LAB')], ['active']);
  assert.equal(
    activeComponentDemand(observations, schedules, [], { ...term, isCurrent: false }).size,
    0,
  );
});

test('the summary uses component and term-scoped rows and deduplicates students across components', () => {
  const offerings = [
    {
      _id: 'O',
      isPublished: true,
      course: {
        code: 'CSEN 501',
        lectureHours: 2,
        labHours: 2,
      },
    },
  ];
  const slots = [{ offering: 'O', type: 'LECTURE', capacity: 50, assignedCount: 50 }];
  const demand = new Map([
    ['O:LECTURE', new Set(['A'])],
    ['O:LAB', new Set(['A', 'B'])],
  ]);
  const all = summarizeDemand(offerings, slots, demand, { hasCoverage: true });
  assert.equal(all.summary.uniqueStudents, 2);
  assert.equal(all.summary.requestedSeats, 3);
  assert.equal(all.summary.shortageCourses, 1);
  assert.equal(all.rows[0].components.LAB.shortage, 2);
  assert.equal(all.rows[0].components.TUTORIAL, undefined);
  const onlyLecture = summarizeDemand(offerings, slots, demand, {
    component: 'LECTURE',
    hasCoverage: true,
  });
  assert.equal(onlyLecture.summary.uniqueStudents, 1);
  assert.deepEqual(Object.keys(onlyLecture.rows[0].components), ['LECTURE']);
  assert.equal(
    summarizeDemand(offerings, slots, demand, { hasCoverage: false }).summary.uniqueStudents,
    null,
  );
});
