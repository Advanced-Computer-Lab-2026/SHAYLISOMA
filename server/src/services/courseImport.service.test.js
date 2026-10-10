import assert from 'node:assert/strict';
import test from 'node:test';
import { Course } from '../models/Course.js';
import { importCourses, parseCourseCsv } from './courseImport.service.js';

const header =
  'code,name,creditHours,type,faculty,majors,recommendedSemester,offeringSeasons,prerequisites';
const row = 'CSEN 301,Algorithms,6,CORE,MET,CS;DMET,3,WINTER,CSEN 102;CSEN 202';
const file = (...rows) => Buffer.from([header, ...rows].join('\n'));

test('reads BOM, quoted names, arrays, and normalized course codes', () => {
  const [course] = parseCourseCsv(
    Buffer.from(
      '\uFEFF' +
        header +
        '\r\n' +
        row.replace('CSEN 301,Algorithms', 'csen301,"Algorithms, part one"'),
    ),
  );
  assert.equal(course.code, 'CSEN 301');
  assert.equal(course.name, 'Algorithms, part one');
  assert.deepEqual(course.majors, ['CS', 'DMET']);
  assert.deepEqual(course.prerequisites, ['CSEN 102', 'CSEN 202']);
  assert.equal(Object.hasOwn(course, 'lectureHours'), false);
});

test('optional component hours are validated when present and blank prerequisites are allowed', () => {
  const [course] = parseCourseCsv(
    Buffer.from(header + ',lectureHours\n' + row.replace('CSEN 102;CSEN 202', '') + ',2'),
  );
  assert.equal(course.lectureHours, 2);
  assert.deepEqual(course.prerequisites, []);
  assert.throws(() => parseCourseCsv(Buffer.from(header + ',lectureHours\n' + row + ',-1')), {
    status: 400,
  });
});

test('rejects missing, duplicate, unknown headers and empty or malformed CSV', () => {
  for (const csv of [
    '',
    header,
    'name\nAlgorithms',
    header + ',code\n' + row + ',CSEN 302',
    header + ',extra\n' + row + ',x',
    header + '\n"unterminated',
  ]) {
    assert.throws(() => parseCourseCsv(Buffer.from(csv)), { status: 400 });
  }
});

test('collects errors across rows and rejects mismatched columns and normalized duplicate codes', () => {
  assert.throws(
    () => parseCourseCsv(file(row.replace(',6,', ',-1,'), row.replace(',CORE,', ',INVALID,'))),
    (error) =>
      error.errors.some(({ field }) => field === 'row 2.creditHours') &&
      error.errors.some(({ field }) => field === 'row 3.type'),
  );
  assert.throws(
    () => parseCourseCsv(file(row, row.replace('CSEN 301', 'csen301'))),
    (error) => error.errors.some(({ field }) => field === 'row 3.code'),
  );
  assert.throws(() => parseCourseCsv(file(row + ',extra')), { status: 400 });
  assert.throws(() => parseCourseCsv(file(row.replace(',6,', ',,'))), { status: 400 });
});

test('row errors are plain sentences that name the row, not validator text', () => {
  const messages = (...rows) => {
    try {
      parseCourseCsv(file(...rows));
    } catch (error) {
      return error.errors.map(({ message }) => message);
    }
    assert.fail('expected the CSV to be rejected');
  };
  assert.deepEqual(messages(row.replace('CS;DMET', 'CS;ARCH')), [
    'Row 2: major must be CS or DMET',
  ]);
  assert.deepEqual(
    messages(row, row.replace(',6,', ',six,'), row.replace(',3,WINTER', ',11,WINTER')),
    ['Row 3: credit hours must be a number', 'Row 4: recommended semester must be 1–10'],
  );
  assert.deepEqual(
    messages(
      row.replace(',6,', ',,').replace(',CORE,', ',LAB,').replace('CSEN 102;', 'nope;'),
    ),
    [
      'Row 2: credit hours is required',
      'Row 2: type must be CORE, ELECTIVE or HUMA',
      'Row 2: prerequisite "nope" must be a course code like CSEN 301',
    ],
  );
  assert.deepEqual(messages(row, row.replace('CSEN 301', 'csen301')), [
    'Row 3: duplicate code CSEN 301; it first appears on row 2',
  ]);
  assert.ok(messages(row, row + ',extra').every((message) => !/Invalid|expected/.test(message)));
});

test('unknown and self prerequisites are reported by row number', async (t) => {
  // Only CSEN 102 is in the catalogue
  t.mock.method(Course, 'distinct', () => ({ session: async () => ['CSEN 102'] }));
  t.mock.method(Course, 'find', () => ({ select: () => ({ session: () => ({ lean: async () => [] }) }) }));
  const transaction = t.mock.method(Course.db, 'transaction', async () => {});
  await assert.rejects(
    importCourses(file(row.replace('CSEN 202', 'CSEN 301'), row.replace('CSEN 301', 'CSEN 302'))),
    (error) => {
      assert.deepEqual(
        error.errors.map(({ message }) => message),
        [
          'Row 2: CSEN 301 cannot be its own prerequisite',
          'Row 3: CSEN 202 is not in the course catalogue',
        ],
      );
      return error.status === 400;
    },
  );
  assert.equal(transaction.mock.callCount(), 0);
});

test('one invalid row prevents the transaction and every database write', async (t) => {
  const transaction = t.mock.method(Course.db, 'transaction', async () => {});
  const write = t.mock.method(Course, 'bulkWrite', async () => {});
  await assert.rejects(importCourses(file(row, row.replace(',6,', ',-1,'))), { status: 400 });
  assert.equal(transaction.mock.callCount(), 0);
  assert.equal(write.mock.callCount(), 0);
});

test('all normalized code upserts share one session and report created/updated counts', async (t) => {
  // The row's prerequisites are courses already in the catalogue
  t.mock.method(Course, 'distinct', (_field, { code }) => ({ session: async () => code.$in }));
  t.mock.method(Course, 'find', () => ({ select: () => ({ session: () => ({ lean: async () => [] }) }) }));
  const session = {};
  t.mock.method(Course.db, 'transaction', async (callback) => callback(session));
  const write = t.mock.method(Course, 'bulkWrite', async () => ({
    upsertedCount: 1,
    matchedCount: 1,
  }));
  assert.deepEqual(await importCourses(file(row, row.replace('CSEN 301', 'csen302'))), {
    total: 2,
    created: 1,
    updated: 1,
  });
  const [operations, options] = write.mock.calls[0].arguments;
  assert.deepEqual(options, { session, ordered: true });
  assert.deepEqual(
    operations.map(({ updateOne }) => updateOne.filter),
    [{ code: 'CSEN 301' }, { code: 'CSEN 302' }],
  );
  assert.ok(
    operations.every(
      ({ updateOne }) => updateOne.upsert && !Object.hasOwn(updateOne.update.$set, 'lectureHours'),
    ),
  );
});

test('a failed bulk write rejects the transaction; duplicate races return 409', async (t) => {
  // The row's prerequisites are courses already in the catalogue
  t.mock.method(Course, 'distinct', (_field, { code }) => ({ session: async () => code.$in }));
  t.mock.method(Course, 'find', () => ({ select: () => ({ session: () => ({ lean: async () => [] }) }) }));
  let rejected = false;
  t.mock.method(Course.db, 'transaction', async (callback) => {
    try {
      return await callback({});
    } catch (error) {
      rejected = true;
      throw error;
    }
  });
  const failure = new Error('Write failed');
  const write = t.mock.method(Course, 'bulkWrite', async () => {
    throw failure;
  });
  await assert.rejects(importCourses(file(row)), (error) => error === failure);
  assert.equal(rejected, true);
  write.mock.mockImplementation(async () => {
    throw Object.assign(new Error('Duplicate'), { code: 11000 });
  });
  await assert.rejects(importCourses(file(row)), { status: 409 });
});
