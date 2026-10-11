import assert from 'node:assert/strict';
import test from 'node:test';
import { createCourseSchema, listCoursesQuery, updateCourseSchema } from './course.validators.js';

test('partial edits do not insert create defaults and can clear prerequisites', () => {
  assert.deepEqual(updateCourseSchema.parse({ name: ' New name ' }), { name: 'New name' });
  assert.deepEqual(updateCourseSchema.parse({ prerequisites: [] }), { prerequisites: [] });
  assert.deepEqual(updateCourseSchema.parse({ code: 'csen301' }), { code: 'CSEN 301' });
  for (const input of [
    {},
    { _id: 'changed' },
    { creditHours: -1 },
    { majors: [] },
    { prerequisites: null },
  ]) {
    assert.equal(updateCourseSchema.safeParse(input).success, false);
  }
});
import { idParamsSchema } from './common.validators.js';

test('catalogue query validates pagination and details validate ObjectIds', () => {
  assert.deepEqual(listCoursesQuery.parse({ page: '2', limit: '20' }), { page: 2, limit: 20 });
  for (const query of [{ page: '0' }, { page: 'abc' }, { limit: '101' }]) {
    assert.equal(listCoursesQuery.safeParse(query).success, false);
  }
  assert.equal(idParamsSchema.safeParse({ id: 'invalid' }).success, false);
  assert.equal(idParamsSchema.safeParse({ id: '000000000000000000000001' }).success, true);
});

const course = {
  code: 'CSEN 301',
  name: 'Data Structures and Algorithms',
  creditHours: 6,
  type: 'CORE',
  faculty: 'MET',
  majors: ['CS', 'DMET'],
  recommendedSemester: 3,
  offeringSeasons: ['WINTER'],
  prerequisites: ['CSEN 102', 'CSEN 202'],
  lectureHours: 2,
  tutorialHours: 2,
  labHours: 2,
};

test('normalizes codes and removes duplicate majors, seasons and prerequisites', () => {
  const parsed = createCourseSchema.parse({
    ...course,
    code: ' csen301 ',
    name: ' Algorithms ',
    majors: ['CS', 'CS'],
    offeringSeasons: ['WINTER', 'WINTER'],
    prerequisites: ['csen102', 'CSEN 102'],
  });
  assert.equal(parsed.code, 'CSEN 301');
  assert.equal(parsed.name, 'Algorithms');
  assert.deepEqual(parsed.majors, ['CS']);
  assert.deepEqual(parsed.offeringSeasons, ['WINTER']);
  assert.deepEqual(parsed.prerequisites, ['CSEN 102']);
});

test('supports core, elective and humanities courses with no prerequisites', () => {
  for (const type of ['CORE', 'ELECTIVE', 'HUMA']) {
    const parsed = createCourseSchema.parse({ ...course, type, prerequisites: [] });
    assert.equal(parsed.type, type);
    assert.deepEqual(parsed.prerequisites, []);
  }
});

test('rejects missing catalogue fields, invalid codes and unsupported enum values', () => {
  for (const change of [
    { code: '???' },
    { name: ' ' },
    { creditHours: undefined },
    { majors: [] },
    { offeringSeasons: [] },
    { faculty: 'OTHER' },
    { majors: ['OTHER'] },
    { type: 'OTHER' },
    { offeringSeasons: ['AUTUMN'] },
    { prerequisites: ['bad'] },
    { recommendedSemester: 0 },
    { recommendedSemester: 11 },
    { recommendedSemester: 2.5 },
    { isPublished: true },
  ])
    assert.equal(createCourseSchema.safeParse({ ...course, ...change }).success, false);
});

test('hours must be finite nonnegative numbers, without restricting valid odd or fractional hours', () => {
  for (const field of ['creditHours', 'lectureHours', 'tutorialHours', 'labHours']) {
    for (const value of [-1, NaN, Infinity, '', '2', null]) {
      assert.equal(createCourseSchema.safeParse({ ...course, [field]: value }).success, false);
    }
    // credit hours are whole numbers; component hours may be fractions
    for (const value of field === 'creditHours' ? [0, 1, 3] : [0, 1, 1.5, 3]) {
      assert.equal(createCourseSchema.safeParse({ ...course, [field]: value }).success, true);
    }
  }
});

test('credit hours must be a whole number; component hours may be fractions', () => {
  const invalid = createCourseSchema.safeParse({ ...course, creditHours: 2.5 });
  assert.equal(invalid.success, false);
  assert.equal(invalid.error.issues[0].message, 'Credit hours must be a whole number');
  assert.equal(
    createCourseSchema.safeParse({ ...course, creditHours: 4, lectureHours: 1.5 }).success,
    true,
  );
  assert.equal(updateCourseSchema.safeParse({ creditHours: 3.2 }).success, false);
});
