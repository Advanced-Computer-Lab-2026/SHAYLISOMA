import assert from 'node:assert/strict';
import test from 'node:test';
import { DAYS } from '../constants/enums.js';
import {
  buildForecast,
  buildStudentPreferences,
  buildTeachingUtilization,
} from './demandPlanning.service.js';

test('teaching utilization counts weighted seat capacity per window and deduplicates group meetings', () => {
  const offerings = [{ _id: 'a', course: { code: 'CSEN 501' } }];
  const long = { day: 'MON', startTime: '08:15', endTime: '11:30' };
  const slots = [
    { offering: 'a', type: 'LAB', capacity: 20, assignedCount: 20, meetings: [long, long] },
    { offering: 'a', type: 'LECTURE', capacity: 80, assignedCount: 0, meetings: [long] },
  ];
  const day = Object.values(DAYS).indexOf('MON');
  const all = buildTeachingUtilization(slots, offerings);
  assert.equal(all[0][day].occupancy, 20);
  assert.equal(all[1][day].groups.length, 2);
  assert.equal(all[2][day].occupancy, null);
  assert.equal(buildTeachingUtilization(slots, offerings, 'LAB')[0][day].occupancy, 100);
  assert.equal(buildTeachingUtilization([], [])[0][day].capacity, 0);
});

test('preference intersections count unique students and retain independent marginals', () => {
  const day = { kind: 'PREFERRED_DAY', value: 'SUN' };
  const time = { kind: 'PREFERRED_TIME', value: '09:30-11:30' };
  const result = buildStudentPreferences([
    { student: { _id: 'one' }, items: [day, day, time, time] },
    { student: { _id: 'one' }, items: [day] },
    { student: { _id: 'two' }, items: [day] },
    { student: { _id: 'three' }, items: [{ kind: 'AVOIDED_TIME', value: '08:15-11:30' }] },
  ]);
  const i = Object.values(DAYS).indexOf('SUN');
  assert.equal(result.respondents, 3);
  assert.equal(result.dayTotals[i], 2);
  assert.equal(result.timeTotals[0], 1);
  assert.equal(result.cells[0][i], 1);
  assert.equal(result.cells[1][i], 1);
  assert.equal(result.cells[2][i], 0);
  assert.equal(buildStudentPreferences([]).respondents, 0);
});

test('forecast uses approved snapshots, filters terms/components, and avoids double-counting reservations', () => {
  const course = {
    _id: 'c',
    code: 'CSEN 501',
    majors: ['CS'],
    offeringSeasons: ['SPRING'],
    lectureHours: 2,
    labHours: 2,
  };
  const term = { _id: 'future', season: 'SPRING' };
  const plan = (id, decision = 'APPROVED') => ({
    student: { _id: id, studentProfile: { major: 'CS' } },
    reviews: [
      {
        decision,
        items: [
          { term: 'future', course: 'c' },
          { term: 'future', course: 'c' },
          { term: 'past', course: 'c' },
        ],
      },
    ],
  });
  const input = {
    plans: [plan('one'), plan('one'), plan('two'), plan('passed'), plan('rejected', 'REJECTED')],
    courses: [course],
    terms: [term],
    offerings: [{ _id: 'o', course: 'c', term: 'future' }],
    slots: [{ _id: 'group', offering: 'o', type: 'LECTURE', capacity: 2, assignedCount: 2 }],
    results: [{ student: 'passed', course: 'c', status: 'PASSED' }],
    schedules: [{ student: 'one', term: 'future', items: [{ slots: ['group'] }] }],
  };
  const rows = buildForecast(input);
  assert.deepEqual(
    rows.map(({ component, projected, plannedCapacity, shortage }) => [
      component,
      projected,
      plannedCapacity,
      shortage,
    ]),
    [
      ['LAB', 2, null, null],
      ['LECTURE', 2, 2, 1],
    ],
  );
  assert.equal(buildForecast({ ...input, component: 'TUTORIAL' }).length, 0);
});
