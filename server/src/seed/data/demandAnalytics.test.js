import assert from 'node:assert/strict';
import test from 'node:test';
import {
  Course,
  CourseOffering,
  GraduationPlan,
  SchedulingPreference,
  Slot,
  StudentSchedule,
  User,
} from '../../models/index.js';
import { EnrollmentDemand } from '../../models/EnrollmentDemand.js';
import { activeComponentDemand, summarizeDemand } from '../../services/demandAnalytics.service.js';
import {
  recommendationsForComponent,
  simulateCapacityChange,
} from '../../services/demandDecisions.service.js';
import {
  buildForecast,
  buildStudentPreferences,
  buildTeachingUtilization,
} from '../../services/demandPlanning.service.js';
import { buildDemandDemo } from './demandAnalytics.js';

const now = new Date('2026-12-08');
const term = { _id: '000000000000000000000001', season: 'WINTER', isCurrent: true };
const future = { _id: '000000000000000000000002', season: 'SPRING', startDate: '2027-03-01' };
const options = {
  now,
  term,
  future,
  advisor: '000000000000000000000003',
  coordinator: '000000000000000000000004',
  passwordHash: 'fixture-only',
};
const fixtures = buildDemandDemo(options);

test('analytics fixtures are portable, deterministic, and valid against the portal schemas', async () => {
  assert.deepEqual(buildDemandDemo(options), fixtures);
  for (const [Model, records] of [
    [Course, fixtures.courses],
    [CourseOffering, fixtures.offerings],
    [Slot, fixtures.slots],
    [User, fixtures.students],
    [StudentSchedule, fixtures.schedules],
    [EnrollmentDemand, fixtures.observations],
    [SchedulingPreference, fixtures.preferences],
    [GraduationPlan, fixtures.plans],
  ]) {
    assert.equal(new Set(records.map(({ _id }) => String(_id))).size, records.length);
    for (const record of records) await new Model(record).validate();
  }
  for (const group of fixtures.slots) {
    const actual = fixtures.schedules.filter((schedule) =>
      schedule.items.some((item) => item.slots.some((slot) => String(slot) === String(group._id))),
    ).length;
    assert.equal(group.assignedCount, actual);
  }
});

test('fixture data exercises the real analytics and all capacity preview operations', () => {
  const courses = new Map(fixtures.courses.map((course) => [String(course._id), course]));
  const students = new Map(fixtures.students.map((student) => [String(student._id), student]));
  const offerings = fixtures.offerings
    .filter((offering) => offering.term === term._id)
    .map((offering) => ({ ...offering, course: courses.get(String(offering.course)) }));
  const observations = fixtures.observations.map((observation) => ({
    ...observation,
    student: students.get(String(observation.student)),
  }));
  const slots = fixtures.slots.filter((slot) => slot.term === term._id);
  const demand = activeComponentDemand(observations, fixtures.schedules, slots, term, now);
  const { rows, summary } = summarizeDemand(offerings, slots, demand, { hasCoverage: true });
  const cases = new Map(rows.map((row) => [row.course.code, row]));
  assert.equal(summary.uniqueStudents, 3);
  assert.deepEqual(
    Object.values(cases.get('CSEN 9801').components).map(({ shortage }) => shortage),
    [3, 3, 3],
  );
  assert.equal(cases.get('CSEN 9802').components.LECTURE.pressure, 100);
  assert.equal(cases.get('CSEN 9802').components.LECTURE.shortage, 0);
  assert.equal(cases.get('CSEN 9805').components.LECTURE.pressure, 100);
  assert.equal(cases.get('CSEN 9805').components.LECTURE.available, 1);
  assert.equal(cases.get('CSEN 9806').components.LAB.pressure, null);
  assert.equal(cases.get('CSEN 9806').components.LAB.shortage, 1);
  assert.equal(cases.get('CSEN 9808').components.LECTURE.occupancy, 150);

  const groupsFor = (code) =>
    slots.filter((slot) => String(slot.offering) === String(cases.get(code)._id));
  const groups = groupsFor('CSEN 9803');
  const group = String(groups[0]._id);
  const target = String(groups[1]._id);
  assert.equal(
    recommendationsForComponent(
      { metrics: cases.get('CSEN 9803').components.TUTORIAL },
      groups,
      new Set(),
    )[0].kind,
    'consolidate',
  );
  assert.equal(
    recommendationsForComponent(
      { metrics: cases.get('CSEN 9804').components.LAB },
      groupsFor('CSEN 9804'),
      new Set(),
    )[0].kind,
    'review',
  );
  assert.equal(
    simulateCapacityChange(groups, 0, { operation: 'consolidate', group, target }).projected
      .capacity,
    10,
  );
  assert.equal(
    simulateCapacityChange(groups, 0, { operation: 'reduce', group, capacity: 4 }).projected
      .capacity,
    14,
  );
  assert.equal(
    simulateCapacityChange(groups, 0, { operation: 'increase', group, capacity: 12 }).projected
      .capacity,
    22,
  );
  assert.equal(
    simulateCapacityChange(groups, 0, { operation: 'add', capacity: 5 }).projected.capacity,
    23,
  );
  assert.throws(() =>
    simulateCapacityChange(groups, 0, { operation: 'reduce', group, capacity: 0 }),
  );

  const occupied = buildTeachingUtilization(groupsFor('CSEN 9808'), offerings)
    .flat()
    .find(({ groups: entries }) => entries.length);
  assert.equal(occupied.occupancy, 150);
  const preferences = buildStudentPreferences(
    fixtures.preferences.map((entry) => ({
      ...entry,
      student: students.get(String(entry.student)),
    })),
  );
  assert.equal(preferences.respondents, 6);
  assert.equal(Math.max(...preferences.cells.flat()), 2);
  assert.equal(
    preferences.dayTotals.reduce((sum, count) => sum + count, 0),
    5,
  );
  assert.equal(
    preferences.timeTotals.reduce((sum, count) => sum + count, 0),
    5,
  );

  const forecast = buildForecast({
    ...fixtures,
    terms: [future],
    results: [],
    plans: fixtures.plans.map((plan) => ({ ...plan, student: students.get(String(plan.student)) })),
  });
  assert.deepEqual(
    forecast.map(({ course, component, projected, plannedCapacity, shortage }) => [
      course.code,
      component,
      projected,
      plannedCapacity,
      shortage,
    ]),
    [
      ['CSEN 9801', 'LAB', 3, 1, 2],
      ['CSEN 9801', 'LECTURE', 3, 1, 2],
      ['CSEN 9801', 'TUTORIAL', 3, null, null],
      ['CSEN 9807', 'LECTURE', 3, 6, 0],
    ],
  );
});
