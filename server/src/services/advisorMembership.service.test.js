import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { User } from '../models/User.js';
import { AdvisorEmail } from '../models/AdvisorEmail.js';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1/req13-tests-unused';
process.env.JWT_SECRET = 'req13-test-only-secret-with-at-least-32-characters';
process.env.SMTP_HOST = '';
process.env.EMAIL_OVERRIDE_TO = '';

const { addAdvisorWithEmail, removeAdvisorWithEmail } =
  await import('./advisorMembership.service.js');


beforeEach((t) => {
  t.mock.method(User.db, 'transaction', async (callback) => callback({}));
});

const id = '000000000000000000000013';

test('REQ-13 sends the correct added/removed email only after the membership update', async (t) => {
  const stored = t.mock.method(AdvisorEmail, 'create', async (email) => email);
  t.mock.method(User, 'updateMany', async () => ({ modifiedCount: 0 })); // REQ-12 unassigning
  const write = t.mock.method(User, 'findOneAndUpdate', (_filter, update) => ({
    select: async () => ({
      _id: id,
      fullName: 'Mona Hassan',
      email: 'advisor.demo@guc.edu.eg',
      advisorProfile: { isInAdvisingSystem: update.$set['advisorProfile.isInAdvisingSystem'] },
    }),
  }));
  for (const [change, action] of [
    [addAdvisorWithEmail, 'added to'],
    [removeAdvisorWithEmail, 'removed from'],
  ]) {
    let mail;
    const callsBefore = write.mock.callCount();
    const result = await change(id, async (input) => {
      assert.equal(write.mock.callCount(), callsBefore + 1);
      mail = input;
      return { delivered: true };
    });
    assert.equal(mail.to, 'advisor.demo@guc.edu.eg');
    assert.ok(mail.subject.includes(action));
    assert.ok(mail.html.includes('Mona Hassan'));
    assert.ok(mail.text.includes(action));
    assert.equal(result.message.includes('SMTP'), false);
    assert.equal(result.advisor._id, id);
    const copy = stored.mock.calls.at(-1).arguments[0];
    assert.equal(copy.advisor, id);
    assert.equal(copy.recipientEmail, mail.to);
    assert.equal(copy.subject, mail.subject);
    assert.equal(copy.text, mail.text);
    assert.match(result.message, /Email sent to the Advisor Inbox/);
  }
});

test('REQ-13 does not send email when membership add/remove is rejected', async (t) => {
  const stored = t.mock.method(AdvisorEmail, 'create', async () => ({}));
  t.mock.method(User, 'findOneAndUpdate', () => ({ select: async () => null }));
  const find = t.mock.method(User, 'findOne', () => ({ select: async () => ({ _id: id }) }));
  let sends = 0;
  const send = async () => {
    sends += 1;
    return { delivered: true };
  };
  for (const change of [addAdvisorWithEmail, removeAdvisorWithEmail]) {
    await assert.rejects(change(id, send), { status: 409 });
  }
  find.mock.mockImplementation(() => ({ select: async () => null }));
  for (const change of [addAdvisorWithEmail, removeAdvisorWithEmail]) {
    await assert.rejects(change(id, send), { status: 404 });
  }
  assert.equal(sends, 0);
  assert.equal(stored.mock.callCount(), 0);
});

test('REQ-13 missing SMTP and transport failures retain the saved membership and report no delivery', async (t) => {
  const stored = t.mock.method(AdvisorEmail, 'create', async (email) => email);
  t.mock.method(User, 'updateMany', async () => ({ modifiedCount: 0 })); // REQ-12 unassigning
  let saved;
  const write = t.mock.method(User, 'findOneAndUpdate', (_filter, update) => ({
    select: async () => {
      saved = {
        _id: id,
        fullName: 'Mona Hassan',
        email: 'advisor.demo@guc.edu.eg',
        advisorProfile: { isInAdvisingSystem: update.$set['advisorProfile.isInAdvisingSystem'] },
      };
      return saved;
    },
  }));
  const withoutSmtp = await addAdvisorWithEmail(id, async () => ({ delivered: false }));
  assert.equal(withoutSmtp.advisor, saved);
  assert.equal(saved.advisorProfile.isInAdvisingSystem, true);
  assert.match(withoutSmtp.message, /Email sent to the Advisor Inbox/);
  const failure = await removeAdvisorWithEmail(id, async () => {
    throw new Error('SMTP password=must-not-expose');
  });
  assert.equal(failure.advisor, saved);
  assert.equal(saved.advisorProfile.isInAdvisingSystem, false);
  assert.equal(failure.message.includes('SMTP'), false);
  assert.equal(failure.message.includes('must-not-expose'), false);
  assert.equal(write.mock.callCount(), 2);
  assert.equal(stored.mock.callCount(), 2);
  assert.match(failure.message, /Email sent to the Advisor Inbox/);
});

test('REQ-13 inbox storage failure reports failure safely and still attempts SMTP', async (t) => {
  t.mock.method(User, 'findOneAndUpdate', () => ({
    select: async () => ({
      _id: id,
      fullName: 'Mona',
      email: 'advisor@guc.edu.eg',
      advisorProfile: { isInAdvisingSystem: true },
    }),
  }));
  t.mock.method(AdvisorEmail, 'create', async () => {
    throw new Error('private database error');
  });
  let sends = 0;
  const result = await addAdvisorWithEmail(id, async () => {
    sends++;
    return { delivered: true };
  });
  assert.equal(sends, 1);
  assert.match(result.message, /could not be saved/);
  assert.equal(result.message.includes('private database error'), false);
  assert.equal(result.advisor.advisorProfile.isInAdvisingSystem, true);
});

test('REQ-12/13 removal notifications follow commit and never follow student or commit failure', async (t) => {
  let committed = false;
  let failStudent = false;
  let failCommit = false;
  t.mock.method(User.db, 'transaction', async (callback) => {
    committed = false;
    const result = await callback({});
    if (failCommit) throw new Error('commit failed');
    committed = true;
    return result;
  });
  t.mock.method(User, 'findOneAndUpdate', () => ({ select: async () => ({
    _id: id, fullName: 'Advisor', email: 'advisor@guc.edu.eg',
    advisorProfile: { isInAdvisingSystem: false },
  }) }));
  t.mock.method(User, 'updateMany', async () => {
    if (failStudent) throw new Error('student failed');
    return { modifiedCount: 0 };
  });
  let sends = 0;
  let stores = 0;
  const send = async () => { assert.equal(committed, true); sends++; return { delivered: true }; };
  const store = async () => { assert.equal(committed, true); stores++; };
  await removeAdvisorWithEmail(id, send, store);
  assert.equal(sends, 1);
  assert.equal(stores, 1);
  failStudent = true;
  await assert.rejects(removeAdvisorWithEmail(id, send, store), /student failed/);
  failStudent = false;
  failCommit = true;
  await assert.rejects(removeAdvisorWithEmail(id, send, store), /commit failed/);
  assert.equal(sends, 1);
  assert.equal(stores, 1);
});
