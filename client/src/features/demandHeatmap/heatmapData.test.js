import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aggregateTimeSlots,
  buildFilterOptions,
  buildHeatmapOfferings,
  EMPTY_FILTERS,
  filterHeatmapOfferings,
  formatOccupancy,
  occupancyLevel,
  timeKey,
} from './heatmapData.js';

const winter = { _id: 'winter', season: 'WINTER', academicYear: '2026/2027' };
const spring = { _id: 'spring', season: 'SPRING', academicYear: '2026/2027' };
const monday = { day: 'MON', startTime: '08:15', endTime: '09:45', room: 'C1' };
const tuesday = { ...monday, day: 'TUE' };
const seatGroup = (_id, assignedCount, capacity, occupancyPercentage) => ({
  _id,
  assignedCount,
  capacity,
  occupancyPercentage,
});
const offering = (_id, term, courseId, groups) => ({
  _id,
  term,
  course: { _id: courseId, code: courseId, name: courseId },
  assignedCount: 7,
  capacity: 10,
  occupancyPercentage: 70,
  groups,
});

const occupancy = [
  offering('winter-a', winter, 'CSEN 202', [
    seatGroup('g1', 10, 10, 100),
    seatGroup('g2', 0, 90, 0),
  ]),
  offering('winter-b', winter, 'DMET 100', [seatGroup('g3', 0, 0, null)]),
  offering('spring-a', spring, 'CSEN 202', [seatGroup('g4', 15, 10, 150)]),
  offering('spring-empty', spring, 'CSEN 301', []),
];
const metadata = {
  offerings: [
    { offeringId: 'winter-a', faculty: 'MET', semesters: [3] },
    { offeringId: 'winter-b', faculty: 'TEST', semesters: [1, 3] },
    { offeringId: 'spring-a', faculty: 'MET', semesters: [4] },
  ],
  groups: [
    {
      groupId: 'g1',
      offeringId: 'winter-a',
      meetings: [monday, { ...monday, room: 'C2' }, tuesday],
    },
    { groupId: 'g2', offeringId: 'winter-a', meetings: [monday] },
    { groupId: 'g3', offeringId: 'winter-b', meetings: [tuesday] },
    { groupId: 'g4', offeringId: 'spring-a', meetings: [monday] },
  ],
};
const rows = buildHeatmapOfferings(
  occupancy,
  metadata,
  new Map([
    ['winter-a', { uniqueStudents: 2 }],
    ['spring-a', { uniqueStudents: 0 }],
  ]),
);

test('EF-11 preserves EF-09 offering and group percentages and EF-10 availability', () => {
  assert.equal(rows[0].occupancyPercentage, 70);
  assert.deepEqual(
    rows[0].groups.map((group) => group.occupancyPercentage),
    [100, 0],
  );
  assert.equal(rows[0].recordedDemand.uniqueStudents, 2);
  assert.equal(rows[1].recordedDemand, undefined);
  assert.equal(rows[2].recordedDemand.uniqueStudents, 0);
  assert.equal(rows[3].faculty, null);
  assert.deepEqual(rows[3].groups, []);
});

test('EF-11 maps fixed occupancy levels, including exact boundaries and unavailable data', () => {
  assert.deepEqual([0, 49.99, 50, 84.99, 85, 150, null, undefined].map(occupancyLevel), [
    'low',
    'low',
    'medium',
    'medium',
    'high',
    'high',
    'unavailable',
    'unavailable',
  ]);
  assert.deepEqual([0, 150, null].map(formatOccupancy), ['0%', '150%', 'N/A']);
});

test('EF-11 aggregates weighted seats once per group and exact time, separately by term', () => {
  const [winterGrid, springGrid] = aggregateTimeSlots(rows);
  const mondayWinter = winterGrid.cells.get(timeKey(monday));
  assert.equal(mondayWinter.assignedCount, 10);
  assert.equal(mondayWinter.capacity, 100);
  assert.equal(mondayWinter.occupancyPercentage, 10);
  assert.equal(mondayWinter.groups.length, 2);
  assert.deepEqual([...mondayWinter.groups[0].rooms], ['C1', 'C2']);
  const tuesdayWinter = winterGrid.cells.get(timeKey(tuesday));
  assert.equal(tuesdayWinter.capacity, 10);
  assert.equal(tuesdayWinter.groups.length, 2);
  assert.equal(springGrid.cells.get(timeKey(monday)).occupancyPercentage, 150);
  const onlyZero = aggregateTimeSlots(
    filterHeatmapOfferings(rows, { ...EMPTY_FILTERS, faculty: 'TEST' }),
  );
  assert.equal(onlyZero[0].cells.get(timeKey(tuesday)).occupancyPercentage, null);
});

test('EF-12 derives choices and applies each supported filter and combined filters', () => {
  const options = buildFilterOptions(rows);
  assert.deepEqual(
    options.semester.map(({ value }) => value),
    ['1', '3', '4'],
  );
  assert.deepEqual(
    options.faculty.map(({ value }) => value),
    ['MET', 'TEST'],
  );
  assert.deepEqual(
    options.course.map(({ value }) => value),
    ['CSEN 202', 'CSEN 301', 'DMET 100'],
  );
  assert.deepEqual(
    options.time.map(({ value }) => value),
    [timeKey(monday), timeKey(tuesday)],
  );
  const filtered = (filters) => filterHeatmapOfferings(rows, { ...EMPTY_FILTERS, ...filters });
  const ids = (filters) => filtered(filters).map((row) => row._id);
  assert.deepEqual(ids({ semester: '3' }), ['winter-a', 'winter-b']);
  assert.deepEqual(ids({ faculty: 'MET' }), ['winter-a', 'spring-a']);
  assert.deepEqual(ids({ course: 'DMET 100' }), ['winter-b']);
  assert.deepEqual(ids({ time: timeKey(tuesday) }), ['winter-a', 'winter-b']);
  const combined = filtered({
    semester: '3',
    faculty: 'MET',
    course: 'CSEN 202',
    time: timeKey(tuesday),
  });
  assert.equal(combined.length, 1);
  assert.equal(combined[0].occupancyPercentage, 70);
  assert.deepEqual(
    combined[0].groups.map((group) => [group._id, group.meetings]),
    [['g1', [tuesday]]],
  );
  assert.equal(aggregateTimeSlots(combined)[0].cells.size, 1);
  assert.deepEqual(filtered({ semester: '4', faculty: 'TEST' }), []);
  assert.deepEqual(
    ids(EMPTY_FILTERS),
    occupancy.map((row) => row._id),
  );
});
