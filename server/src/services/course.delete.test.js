import assert from 'node:assert/strict';
import test from 'node:test';
import { Course } from '../models/Course.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { Slot } from '../models/Slot.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { CourseResult } from '../models/CourseResult.js';
import { deleteCourse } from './course.service.js';

const id = '000000000000000000000001';
const models = [CourseOffering, Slot, StudentSchedule, CourseResult, Course];
function setup(t, blockedModel) {
  const session = {};
  const transaction = t.mock.method(Course.db, 'transaction', async (callback) =>
    callback(session),
  );
  const remove = t.mock.method(Course, 'findOneAndDelete', async () => ({
    _id: id,
    code: 'CSEN 301',
  }));
  const checks = models.map((Model) =>
    t.mock.method(Model, 'exists', () => ({
      session: async (provided) => {
        assert.equal(provided, session);
        return Model === blockedModel ? { _id: id } : null;
      },
    })),
  );
  return { session, transaction, remove, checks };
}

test('unreferenced course deletion checks every existing reference type in a transaction', async (t) => {
  const { session, remove, checks } = setup(t);
  assert.deepEqual(await deleteCourse(id), { _id: id });
  assert.deepEqual(remove.mock.calls[0].arguments, [{ _id: id }, { session }]);
  assert.deepEqual(
    checks.map((check) => check.mock.calls[0].arguments[0]),
    [
      { course: id },
      { course: id },
      { 'items.course': id },
      { course: id },
      { prerequisites: 'CSEN 301' },
    ],
  );
});

for (const Model of models) {
  test(`a ${Model.modelName} reference rejects the deletion transaction`, async (t) => {
    setup(t, Model);
    await assert.rejects(
      deleteCourse(id),
      (error) => error.status === 409 && error.message.includes('CSEN 301'),
    );
  });
}

test('missing or already deleted course returns 404', async (t) => {
  const { remove, checks } = setup(t);
  remove.mock.mockImplementation(async () => null);
  await assert.rejects(deleteCourse(id), { status: 404 });
  assert.ok(checks.every((check) => check.mock.callCount() === 0));
});

test('reference-query failure rejects rather than commits deletion', async (t) => {
  const { checks } = setup(t);
  const failure = new Error('Query failed');
  checks[0].mock.mockImplementation(() => ({
    session: async () => {
      throw failure;
    },
  }));
  await assert.rejects(deleteCourse(id), (error) => error === failure);
});
