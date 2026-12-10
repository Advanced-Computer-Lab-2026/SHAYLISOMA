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
  assert.equal(summary.uniqueStudents, 12);
  assert.deepEqual(
    Object.values(cases.get('CSEN 9801').components).map(({ shortage }) => shortage),
    [12, 12, 12],
  );
  const highLabs = slots.filter(
    (slot) => String(slot.offering) === String(cases.get('CSEN 9801')._id) && slot.type === 'LAB',
  );
  assert.equal(highLabs.length, 2);
  const high = cases.get('CSEN 9801').components.LAB;
  assert.deepEqual([high.capacity, high.assigned, high.unmet, high.shortage], [48, 48, 12, 12]);
  assert.equal(
    recommendationsForComponent({ metrics: high }, highLabs, new Set())[0].priority,
    'High',
  );
  const labWindow = buildTeachingUtilization(highLabs, offerings)
    .flat()
    .find(({ groups }) => groups.length);
  assert.equal(labWindow.capacity, cases.get('CSEN 9801').components.LAB.capacity);
  assert.equal(labWindow.assigned, cases.get('CSEN 9801').components.LAB.assigned);
  assert.throws(
    () =>
      simulateCapacityChange(highLabs, 12, {
        operation: 'consolidate',
        group: String(highLabs[0]._id),
        target: String(highLabs[1]._id),
      }),
    { status: 409 },
  );
  assert.equal(cases.get('CSEN 9802').components.LECTURE.pressure, 100);
  assert.equal(cases.get('CSEN 9802').components.LECTURE.shortage, 0);
  assert.equal(cases.get('CSEN 9805').components.LECTURE.pressure, 100);
  assert.equal(cases.get('CSEN 9805').components.LECTURE.available, 3);
  assert.equal(cases.get('CSEN 9806').components.LAB.capacity, 24);
  assert.equal(cases.get('CSEN 9806').components.LAB.shortage, 1);
  assert.equal(cases.get('CSEN 9808').components.LECTURE.occupancy, 112.5);

  const groupsFor = (code) =>
    slots.filter((slot) => String(slot.offering) === String(cases.get(code)._id));
  for (const [code, component, priority, mergeStatus] of [
    ['CSEN 9809', 'LAB', 'Low', 'Feasible'],
    ['CSEN 9810', 'TUTORIAL', 'Medium', 'Blocked'],
  ]) {
    const componentGroups = groupsFor(code);
    const metrics = cases.get(code).components[component];
    const [recommendation] = recommendationsForComponent({ metrics }, componentGroups, new Set());
    assert.equal(recommendation.priority, priority);
    assert.equal(recommendation.mergeStatus, mergeStatus);
    const [source, target] = componentGroups;
    const preview = () =>
      simulateCapacityChange(componentGroups, metrics.unmet, {
        operation: 'consolidate',
        group: String(source._id),
        target: String(target._id),
      });
    if (mergeStatus === 'Feasible') {
      assert.equal(preview().projected.shortage, 0);
    } else {
      assert.throws(preview, { status: 409 });
    }
  }
  const groups = groupsFor('CSEN 9803');
  const group = String(groups[0]._id);
  const target = String(groups[1]._id);
  const medium = cases.get('CSEN 9803').components.TUTORIAL;
  const low = cases.get('CSEN 9804').components.LAB;
  assert.deepEqual([medium.capacity, medium.assigned, medium.unmet], [74, 47, 6]);
  assert.deepEqual([low.capacity, low.assigned, low.unmet], [48, 7, 2]);
  assert.ok(medium.occupancy > low.occupancy);
  assert.ok(medium.pressure >= 70 && medium.pressure <= 100);
  assert.ok(low.pressure < 70);
  assert.equal(
    recommendationsForComponent({ metrics: medium }, groups, new Set())[0].priority,
    'Medium',
  );
  const lowGroups = groupsFor('CSEN 9804');
  for (const [componentGroups, metrics] of [
    [groups, medium],
    [lowGroups, low],
  ]) {
    const windows = buildTeachingUtilization(componentGroups, offerings).flat();
    assert.equal(
      windows.reduce((sum, cell) => sum + cell.capacity, 0),
      metrics.capacity,
    );
    assert.equal(
      windows.reduce((sum, cell) => sum + cell.assigned, 0),
      metrics.assigned,
    );
  }
  assert.equal(
    recommendationsForComponent({ metrics: low }, lowGroups, new Set())[0].priority,
    'Low',
  );
  const lowMerge = {
    operation: 'consolidate',
    group: String(lowGroups[0]._id),
    target: String(lowGroups[1]._id),
  };
  assert.throws(() => simulateCapacityChange(lowGroups, low.unmet, lowMerge), { status: 409 });
  const sameTime = [lowGroups[0], { ...lowGroups[1], meetings: lowGroups[0].meetings }];
  assert.equal(simulateCapacityChange(sameTime, low.unmet, lowMerge).projected.shortage, 0);
  const merged = simulateCapacityChange(groups, medium.unmet, {
    operation: 'consolidate',
    group,
    target,
  });
  assert.equal(merged.projected.capacity, 54);
  assert.equal(merged.projected.available, 7);
  assert.equal(merged.projected.shortage, 0);
  assert.equal(
    simulateCapacityChange(groups, 0, { operation: 'reduce', group, capacity: 16 }).projected
      .capacity,
    70,
  );
  assert.equal(
    simulateCapacityChange(groups, 0, { operation: 'increase', group, capacity: 36 }).projected
      .capacity,
    90,
  );
  assert.equal(
    simulateCapacityChange(groups, 0, { operation: 'add', capacity: 24 }).projected.capacity,
    98,
  );
  assert.throws(() =>
    simulateCapacityChange(groups, 0, { operation: 'reduce', group, capacity: 0 }),
  );

  const occupied = buildTeachingUtilization(groupsFor('CSEN 9808'), offerings)
    .flat()
    .find(({ groups: entries }) => entries.length);
  assert.equal(occupied.occupancy, 112.5);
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
  const labForecast = forecast.find(
    ({ course, component }) => course.code === 'CSEN 9801' && component === 'LAB',
  );
  const futureLabs = fixtures.slots.filter(
    ({ offering, type }) => String(offering) === String(labForecast.offering) && type === 'LAB',
  );
  assert.equal(futureLabs.length, 2);
  const preview = simulateCapacityChange(
    futureLabs,
    labForecast.projected - labForecast.alreadyReserved,
    {
      operation: 'add',
      capacity: labForecast.shortage,
    },
  );
  assert.equal(preview.current.shortage, 6);
  assert.equal(preview.projected.shortage, 0);
  assert.deepEqual(
    forecast.map(({ course, component, projected, plannedCapacity, shortage }) => [
      course.code,
      component,
      projected,
      plannedCapacity,
      shortage,
    ]),
    [
      ['CSEN 9801', 'LAB', 54, 48, 6],
      ['CSEN 9801', 'LECTURE', 54, 48, 6],
      ['CSEN 9801', 'TUTORIAL', 54, 56, 0],
      ['CSEN 9807', 'LECTURE', 30, 60, 0],
    ],
  );
});
