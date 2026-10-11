import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { User } from '../models/User.js';
import { getUser, listUsers, setAccountActive } from './user.service.js';

beforeEach((t) => {
  t.mock.method(User.db, 'transaction', async (callback) => callback({}));
});

const id = '000000000000000000000001';

test('REQ-10 activation changes only isActive for every role and projects safe fields', async (t) => {
  // Deactivating an advisor also unassigns their students (no students in these fixtures)
  t.mock.method(User, 'updateMany', async () => ({ modifiedCount: 0 }));
  let returned;
  let projection;
  const write = t.mock.method(User, 'findOneAndUpdate', () => ({
    select: async (fields) => {
      projection = fields;
      return returned;
    },
  }));
  for (const role of ['ADMIN', 'COORDINATOR', 'ADVISOR', 'STUDENT']) {
    for (const isActive of [false, true]) {
      returned = { _id: id, role, isActive };
      assert.equal(await setAccountActive(id, isActive), returned);
      assert.deepEqual(write.mock.calls.at(-1).arguments, [
        { _id: id },
        { $set: { isActive } },
        { returnDocument: 'after', runValidators: true, session: {} },
      ]);
      assert.equal(projection, '_id fullName email role isActive studentProfile.studentId');
    }
  }
});

test('REQ-10 missing accounts return 404 for reads and status changes', async (t) => {
  t.mock.method(User, 'findById', () => ({ select: async () => null }));
  t.mock.method(User, 'findOneAndUpdate', () => ({ select: async () => null }));
  await assert.rejects(getUser(id), { status: 404 });
  await assert.rejects(setAccountActive(id, false), { status: 404 });
});

test('REQ-10 account listing combines escaped search, role, status, and pagination', async (t) => {
  let projection;
  let offset;
  let limit;
  const cursor = {
    sort() {
      return this;
    },
    skip(value) {
      offset = value;
      return this;
    },
    limit(value) {
      limit = value;
      return this;
    },
    select: async (fields) => {
      projection = fields;
      return [{ _id: id }];
    },
  };
  const find = t.mock.method(User, 'find', () => cursor);
  const count = t.mock.method(User, 'countDocuments', async () => 21);
  const result = await listUsers({
    search: 'a.*',
    role: 'ADVISOR',
    accountStatus: 'INACTIVE',
    page: 2,
    limit: 20,
  });
  const filter = find.mock.calls[0].arguments[0];
  assert.equal(filter.role, 'ADVISOR');
  assert.equal(filter.isActive, false);
  assert.equal(filter.$or[0].fullName.test('a.*'), true);
  assert.equal(filter.$or[0].fullName.test('alice'), false);
  assert.deepEqual(count.mock.calls[0].arguments, [filter]);
  assert.equal(offset, 20);
  assert.equal(limit, 20);
  assert.equal(projection.includes('passwordHash'), false);
  assert.deepEqual(result.meta, { page: 2, limit: 20, total: 21 });
});
