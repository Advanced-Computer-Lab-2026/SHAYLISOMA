import assert from 'node:assert/strict';
import test from 'node:test';
import { User } from '../models/User.js';
import { addAdvisor, listAdvisors, lookupAdvisor, removeAdvisor } from './advisor.service.js';

const id = '000000000000000000000011';

test('REQ-12 removal updates only membership and removedAt with a safe projection', async (t) => {
  const advisor = { _id: id, advisorProfile: { isInAdvisingSystem: false } };
  let projection;
  const write = t.mock.method(User, 'findOneAndUpdate', () => ({
    select: async (fields) => {
      projection = fields;
      return advisor;
    },
  }));
  assert.equal(await removeAdvisor(id), advisor);
  const [filter, update, options] = write.mock.calls[0].arguments;
  assert.deepEqual(filter, {
    _id: id,
    role: 'ADVISOR',
    'advisorProfile.isInAdvisingSystem': true,
  });
  assert.deepEqual(Object.keys(update), ['$set']);
  assert.deepEqual(Object.keys(update.$set).sort(), [
    'advisorProfile.isInAdvisingSystem',
    'advisorProfile.removedAt',
  ]);
  assert.equal(update.$set['advisorProfile.isInAdvisingSystem'], false);
  assert.ok(update.$set['advisorProfile.removedAt'] instanceof Date);
  assert.deepEqual(options, { returnDocument: 'after', runValidators: true });
  assert.equal(projection, '_id fullName email isActive advisorProfile');
});

test('REQ-12 repeated removal is 409 and missing or non-Advisor accounts are 404', async (t) => {
  t.mock.method(User, 'findOneAndUpdate', () => ({ select: async () => null }));
  const find = t.mock.method(User, 'findOne', () => ({ select: async () => ({ _id: id }) }));
  await assert.rejects(removeAdvisor(id), { status: 409 });
  assert.deepEqual(find.mock.calls[0].arguments, [{ _id: id, role: 'ADVISOR' }]);
  find.mock.mockImplementation(() => ({ select: async () => null }));
  await assert.rejects(removeAdvisor(id), { status: 404 });
});

test('REQ-12 propagates failed writes instead of reporting successful removal', async (t) => {
  const failure = new Error('Database update failed');
  t.mock.method(User, 'findOneAndUpdate', () => ({
    select: async () => {
      throw failure;
    },
  }));
  await assert.rejects(removeAdvisor(id), (error) => error === failure);
});

test('REQ-11 lookup returns an existing Advisor name and email with a safe projection', async (t) => {
  const advisor = { _id: id, fullName: 'Youssef Ibrahim', email: 'advisor4.demo@guc.edu.eg' };
  let projection;
  const find = t.mock.method(User, 'findOne', () => ({
    select: async (fields) => {
      projection = fields;
      return advisor;
    },
  }));
  assert.equal(await lookupAdvisor(advisor.email), advisor);
  assert.deepEqual(find.mock.calls[0].arguments, [{ email: advisor.email, role: 'ADVISOR' }]);
  assert.equal(projection, '_id fullName email isActive advisorProfile');
  find.mock.mockImplementation(() => ({ select: async () => null }));
  await assert.rejects(lookupAdvisor('missing@guc.edu.eg'), (error) => {
    assert.equal(error.status, 404);
    assert.equal(error.errors[0].field, 'email');
    return true;
  });
});

test('REQ-11 add changes membership and addedAt without changing activation or past removal', async (t) => {
  const advisor = { _id: id, isActive: false, advisorProfile: { isInAdvisingSystem: true } };
  const write = t.mock.method(User, 'findOneAndUpdate', () => ({ select: async () => advisor }));
  assert.equal(await addAdvisor(id), advisor);
  const [filter, update, options] = write.mock.calls[0].arguments;
  assert.deepEqual(filter, {
    _id: id,
    role: 'ADVISOR',
    'advisorProfile.isInAdvisingSystem': { $ne: true },
  });
  assert.deepEqual(Object.keys(update.$set).sort(), [
    'advisorProfile.addedAt',
    'advisorProfile.isInAdvisingSystem',
  ]);
  assert.equal(update.$set['advisorProfile.isInAdvisingSystem'], true);
  assert.ok(update.$set['advisorProfile.addedAt'] instanceof Date);
  assert.deepEqual(options, { returnDocument: 'after', runValidators: true });
});

test('REQ-11 distinguishes duplicate membership from missing or wrong-role accounts', async (t) => {
  t.mock.method(User, 'findOneAndUpdate', () => ({ select: async () => null }));
  const find = t.mock.method(User, 'findOne', () => ({ select: async () => ({ _id: id }) }));
  await assert.rejects(addAdvisor(id), { status: 409 });
  assert.deepEqual(find.mock.calls[0].arguments, [{ _id: id, role: 'ADVISOR' }]);
  find.mock.mockImplementation(() => ({ select: async () => null }));
  await assert.rejects(addAdvisor(id), { status: 404 });
});

test('REQ-11 membership list includes only Advisors in the system', async (t) => {
  const cursor = {
    sort() {
      return this;
    },
    skip() {
      return this;
    },
    limit() {
      return this;
    },
    select: async () => [],
  };
  const find = t.mock.method(User, 'find', () => cursor);
  t.mock.method(User, 'countDocuments', async () => 0);
  assert.deepEqual(await listAdvisors({}), { data: [], meta: { page: 1, limit: 20, total: 0 } });
  assert.deepEqual(find.mock.calls[0].arguments, [
    { role: 'ADVISOR', 'advisorProfile.isInAdvisingSystem': true },
  ]);
});
