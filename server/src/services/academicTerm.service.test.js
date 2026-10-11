import assert from 'node:assert/strict';
import test from 'node:test';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { updateAcademicTerm } from './academicTerm.service.js';

const id = '000000000000000000000001';
const existing = {
  _id: id,
  __v: 0,
  season: 'WINTER',
  academicYear: '2026/2027',
  startDate: new Date('2026-09-01T00:00:00Z'),
  endDate: new Date('2027-02-01T00:00:00Z'),
  teachingStartDate: new Date('2026-09-15T00:00:00Z'),
  teachingEndDate: new Date('2027-01-15T00:00:00Z'),
  advisingDeadline: new Date('2026-10-01T00:00:00Z'),
  swapDeadline: new Date('2026-10-15T00:00:00Z'),
};

test('missing term returns 404 without writing', async (t) => {
  t.mock.method(AcademicTerm, 'findById', async () => null);
  const write = t.mock.method(AcademicTerm, 'findOneAndUpdate', async () => null);
  await assert.rejects(updateAcademicTerm(id, { season: 'SPRING' }), { status: 404 });
  assert.equal(write.mock.callCount(), 0);
});

test('partial edit validates dates against the saved counterpart before writing', async (t) => {
  t.mock.method(AcademicTerm, 'findById', async () => existing);
  const write = t.mock.method(AcademicTerm, 'findOneAndUpdate', async () => null);
  await assert.rejects(
    updateAcademicTerm(id, { startDate: new Date('2028-01-01T00:00:00Z') }),
    (error) => error.status === 400 && error.errors.some(({ field }) => field === 'endDate'),
  );
  assert.equal(write.mock.callCount(), 0);
});

test('valid partial edit updates only requested fields and guards concurrent writes', async (t) => {
  t.mock.method(AcademicTerm, 'findById', async () => existing);
  const change = { advisingDeadline: new Date('2026-10-05T00:00:00Z') };
  const write = t.mock.method(AcademicTerm, 'findOneAndUpdate', async () => ({
    ...existing,
    ...change,
    __v: 1,
  }));
  const updated = await updateAcademicTerm(id, change);
  assert.equal(updated.advisingDeadline, change.advisingDeadline);
  assert.deepEqual(write.mock.calls[0].arguments, [
    { _id: id, __v: 0 },
    { $set: change, $inc: { __v: 1 } },
    { returnDocument: 'after', runValidators: true },
  ]);
});

test('concurrent change and duplicate season/year return 409', async (t) => {
  t.mock.method(AcademicTerm, 'findById', async () => existing);
  const write = t.mock.method(AcademicTerm, 'findOneAndUpdate', async () => null);
  // A valid edit (a Spring term can't start in September, so the change stays a Winter date)
  const change = { advisingDeadline: new Date('2026-10-02T00:00:00Z') };
  await assert.rejects(updateAcademicTerm(id, change), { status: 409 });
  write.mock.mockImplementation(async () => {
    throw Object.assign(new Error('duplicate'), { code: 11000 });
  });
  await assert.rejects(
    updateAcademicTerm(id, change),
    (error) => error.status === 409 && error.errors[0].field === 'academicYear',
  );
});
