import assert from 'node:assert/strict';
import test from 'node:test';
import { Course } from '../models/Course.js';
import {
  createCourse,
  getCourse,
  listCourses,
  prerequisiteErrors,
  prerequisiteLoops,
  updateCourse,
} from './course.service.js';

test('editing a course sends only changed fields and preserves prerequisite references on rename', async (t) => {
  const session = {};
  t.mock.method(Course.db, 'transaction', async (callback) => callback(session));
  t.mock.method(Course, 'findById', () => ({ session: async () => ({ code: 'CSEN 301' }) }));
  const updated = { _id: '000000000000000000000001', code: 'CSEN 302' };
  const write = t.mock.method(Course, 'findOneAndUpdate', async () => updated);
  const references = t.mock.method(Course, 'updateMany', async () => ({}));
  assert.equal(await updateCourse(updated._id, { code: 'CSEN 302' }), updated);
  assert.deepEqual(write.mock.calls[0].arguments, [
    { _id: updated._id },
    { $set: { code: 'CSEN 302' } },
    { returnDocument: 'after', runValidators: true, session },
  ]);
  assert.deepEqual(references.mock.calls[0].arguments, [
    { prerequisites: 'CSEN 301' },
    { $set: { 'prerequisites.$[code]': 'CSEN 302' } },
    { arrayFilters: [{ code: 'CSEN 301' }], session },
  ]);
});

test('ordinary edits do not rewrite prerequisites; missing course returns 404', async (t) => {
  t.mock.method(Course.db, 'transaction', async (callback) => callback({}));
  const find = t.mock.method(Course, 'findById', () => ({
    session: async () => ({ code: 'CSEN 301' }),
  }));
  t.mock.method(Course, 'findOneAndUpdate', async () => ({ code: 'CSEN 301', name: 'Updated' }));
  const references = t.mock.method(Course, 'updateMany', async () => ({}));
  await updateCourse('000000000000000000000001', { name: 'Updated' });
  assert.equal(references.mock.callCount(), 0);
  find.mock.mockImplementation(() => ({ session: async () => null }));
  await assert.rejects(updateCourse('000000000000000000000001', { name: 'Updated' }), {
    status: 404,
  });
});

test('duplicate codes and failed prerequisite rewrites fail the edit transaction', async (t) => {
  t.mock.method(Course.db, 'transaction', async (callback) => callback({}));
  t.mock.method(Course, 'findById', () => ({ session: async () => ({ code: 'CSEN 301' }) }));
  const write = t.mock.method(Course, 'findOneAndUpdate', async () => {
    throw Object.assign(new Error('duplicate'), { code: 11000 });
  });
  await assert.rejects(
    updateCourse('000000000000000000000001', { code: 'CSEN 302' }),
    (error) => error.status === 409 && error.errors[0].field === 'code',
  );
  write.mock.mockImplementation(async () => ({ code: 'CSEN 302' }));
  const failure = new Error('Reference update failed');
  t.mock.method(Course, 'updateMany', async () => {
    throw failure;
  });
  await assert.rejects(
    updateCourse('000000000000000000000001', { code: 'CSEN 302' }),
    (error) => error === failure,
  );
});

test('course details return the requested record or 404 when absent', async (t) => {
  const course = { _id: '000000000000000000000001', code: 'CSEN 301' };
  const find = t.mock.method(Course, 'findById', async () => course);
  assert.equal(await getCourse(course._id), course);
  assert.deepEqual(find.mock.calls[0].arguments, [course._id]);
  find.mock.mockImplementation(async () => null);
  await assert.rejects(getCourse(course._id), { status: 404 });
});

test('catalogue applies paging and code order and returns total count', async (t) => {
  const rows = [{ code: 'CSEN 301' }];
  const calls = {};
  const cursor = {
    sort(value) {
      calls.sort = value;
      return this;
    },
    skip(value) {
      calls.skip = value;
      return this;
    },
    limit(value) {
      calls.limit = value;
      return Promise.resolve(rows);
    },
  };
  t.mock.method(Course, 'find', () => cursor);
  t.mock.method(Course, 'countDocuments', async () => 21);
  assert.deepEqual(await listCourses({ page: 2, limit: 20 }), {
    data: rows,
    meta: { page: 2, limit: 20, total: 21 },
  });
  assert.deepEqual(calls, { sort: { code: 1, _id: 1 }, skip: 20, limit: 20 });
});

test('returns the saved record from MongoDB', async (t) => {
  const input = { code: 'CSEN 301' };
  const saved = { ...input, _id: '000000000000000000000001' };
  const create = t.mock.method(Course, 'create', async () => saved);
  assert.equal(await createCourse(input), saved);
  assert.deepEqual(create.mock.calls[0].arguments, [input]);
});

test('a unique-index collision becomes a 409 error on the code field', async (t) => {
  t.mock.method(Course, 'create', async () => {
    throw Object.assign(new Error('duplicate'), { code: 11000 });
  });
  await assert.rejects(
    createCourse({ code: 'CSEN 301' }),
    (error) => error.status === 409 && error.errors[0].field === 'code',
  );
});

test('database failures are propagated rather than reported as successful creation', async (t) => {
  const failure = new Error('Database unavailable');
  t.mock.method(Course, 'create', async () => {
    throw failure;
  });
  await assert.rejects(createCourse({ code: 'CSEN 301' }), (error) => error === failure);
});

test('REQ-18/128 prerequisites must exist in the catalogue or the same file, and never be the course itself', async (t) => {
  t.mock.method(Course, 'distinct', () => ({ session: async () => ['CSEN 102'] }));
  t.mock.method(Course, 'find', () => ({ select: () => ({ session: () => ({ lean: async () => [] }) }) }));
  assert.deepEqual(
    await prerequisiteErrors([
      { code: 'CSEN 301', prerequisites: ['CSEN 102', 'CSEN 202'] }, // CSEN 202 is in the file
      { code: 'CSEN 202', prerequisites: ['CSEN 102'] },
    ]),
    [],
  );
  const errors = await prerequisiteErrors([
    { code: 'CSEN 999', prerequisites: ['CSEN 999', 'XXXX 1'] },
  ]);
  assert.deepEqual(
    errors.map((error) => error.message),
    ['CSEN 999 cannot be its own prerequisite', 'XXXX 1 is not in the course catalogue'],
  );
});

test('REQ-18/128 prerequisites may not loop back to the course', () => {
  assert.deepEqual(
    prerequisiteLoops([
      { code: 'CSEN 1970', prerequisites: ['CSEN 1971'] },
      { code: 'CSEN 1971', prerequisites: ['CSEN 1970'] },
    ]).map((error) => error.message),
    [
      "Prerequisites can't loop: CSEN 1970 → CSEN 1971 → CSEN 1970",
      "Prerequisites can't loop: CSEN 1971 → CSEN 1970 → CSEN 1971",
    ],
  );
  // through the catalogue: new A needs B, and B already needs A
  assert.equal(
    prerequisiteLoops([{ code: 'A', prerequisites: ['B'] }], [{ code: 'B', prerequisites: ['A'] }])
      .length,
    1,
  );
  assert.deepEqual(
    prerequisiteLoops([{ code: 'CSEN 301', prerequisites: ['CSEN 202'] }], [{ code: 'CSEN 202', prerequisites: ['CSEN 102'] }]),
    [],
  );
});
