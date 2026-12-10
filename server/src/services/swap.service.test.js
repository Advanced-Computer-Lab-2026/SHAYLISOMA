import assert from 'node:assert/strict';
import test from 'node:test';
import { SWAP_STATUSES } from '../constants/enums.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { NotificationDelivery } from '../models/NotificationDelivery.js';
import { Slot } from '../models/Slot.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { SwapRequest } from '../models/SwapRequest.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import {
  eligibleSwapGroupForResponse,
  ensureBeforeSwapDeadline,
  completeSwapRequest,
  isSwapRequestEligible,
  requestStatusForRead,
} from './swap.service.js';

const now = new Date('2026-11-01T12:00:00.000Z');

test('REQ-35 deadline is exclusive: exactly at or after it is closed', () => {
  const term = { swapDeadline: new Date(now.getTime() + 1) };
  assert.doesNotThrow(() => ensureBeforeSwapDeadline(term, now));
  assert.throws(
    () => ensureBeforeSwapDeadline({ swapDeadline: now }, now),
    (error) => error instanceof AppError && error.status === 409,
  );
  assert.throws(
    () => ensureBeforeSwapDeadline({ swapDeadline: new Date(now.getTime() - 1) }, now),
    (error) => error instanceof AppError && error.status === 409,
  );
});

test('REQ-38 reads an overdue open request as expired even when it remains open in MongoDB', () => {
  const request = {
    status: SWAP_STATUSES.OPEN,
    term: { swapDeadline: new Date(now.getTime()) },
  };
  assert.equal(requestStatusForRead(request, now), SWAP_STATUSES.EXPIRED);
  assert.equal(request.status, SWAP_STATUSES.OPEN);
});

test('REQ-38 preserves persisted terminal statuses and non-expired open status', () => {
  assert.equal(
    requestStatusForRead({ status: SWAP_STATUSES.WITHDRAWN, term: { swapDeadline: now } }, now),
    SWAP_STATUSES.WITHDRAWN,
  );
  assert.equal(
    requestStatusForRead(
      { status: SWAP_STATUSES.OPEN, term: { swapDeadline: new Date(now.getTime() + 1) } },
      now,
    ),
    SWAP_STATUSES.OPEN,
  );
});

test('REQ-35 database index permits at most one open request per requester', () => {
  const openIndex = SwapRequest.schema
    .indexes()
    .find(([keys, options]) => keys.requester === 1 && options.unique);
  assert.ok(openIndex);
  assert.deepEqual(openIndex[1].partialFilterExpression, { status: SWAP_STATUSES.OPEN });
});

test('REQ-36 eligible schedule response is an explicit identity-free allowlist', () => {
  const identityValues = [
    'requester-user-id',
    'requester@example.com',
    'Requester Name',
    '64-12345',
    'nested-user-id',
    'nested@example.com',
    'Nested Name',
    '64-54321',
  ];
  const group = eligibleSwapGroupForResponse({
    _id: 'template-id',
    requester: identityValues[0],
    fullName: identityValues[2],
    email: identityValues[1],
    studentId: identityValues[3],
    groupNumber: 4,
    major: 'CS',
    semester: 5,
    items: [
      {
        course: {
          _id: 'course-id',
          code: 'CSEN 501',
          name: 'Algorithms',
          user: identityValues[4],
          email: identityValues[5],
          fullName: identityValues[6],
          studentId: identityValues[7],
        },
        slots: [
          {
            _id: 'slot-id',
            type: 'LECTURE',
            groupNumber: 1,
            user: identityValues[4],
            meetings: [
              {
                day: 'SAT',
                startTime: '08:15',
                endTime: '09:45',
                room: 'H5',
                requester: identityValues[0],
                email: identityValues[1],
                fullName: identityValues[2],
                studentId: identityValues[3],
              },
            ],
          },
        ],
      },
    ],
  });
  const serialized = JSON.stringify({ data: { requests: [{ requesterSchedule: group }] } });
  for (const value of identityValues) assert.equal(serialized.includes(value), false);
  for (const field of ['requester', 'user', 'email', 'fullName', 'studentId'])
    assert.equal(serialized.includes(`"${field}"`), false);
  assert.match(serialized, /CSEN 501/);
  assert.match(serialized, /08:15/);
});

const termId = 'term-current';
const viewerId = '000000000000000000000021';
const requesterId = '000000000000000000000022';
const completionNow = new Date('2026-11-01T12:00:00.000Z');

function makeSwapFixture() {
  const course = {
    _id: 'course-csen-501',
    code: 'CSEN 501',
    name: 'Data Base I',
    lectureHours: 2,
    tutorialHours: 0,
    labHours: 0,
  };
  const makeSlot = (id, groupNumber) => ({
    _id: id,
    course,
    term: termId,
    type: 'LECTURE',
    groupNumber,
    meetings: [{ day: 'SAT', startTime: '08:15', endTime: '09:45', room: 'H5' }],
    offering: {
      _id: `offering-${id}`,
      course: course._id,
      term: termId,
      isPublished: true,
      eligibleGroups: [{ major: 'CS', semester: 5 }],
    },
    assignedCount: 1,
    capacity: 1,
    __v: 0,
  });
  const viewerSlot = makeSlot('slot-viewer', 1);
  const requesterSlot = makeSlot('slot-requester', 2);
  const makeSchedule = (student, templateId, groupNumber, slot) => ({
    _id: student === viewerId ? '000000000000000000000031' : '000000000000000000000032',
    student,
    term: termId,
    source: 'TEMPLATE',
    template: { _id: templateId, groupNumber, major: 'CS', semester: 5 },
    items: [{ course, slots: [slot] }],
    processedAt: new Date('2026-10-20T12:00:00.000Z'),
    version: 4,
    preservedField: `keep-${student}`,
  });
  const viewerSchedule = makeSchedule(viewerId, 'template-viewer', 1, viewerSlot);
  const requesterSchedule = makeSchedule(requesterId, 'template-requester', 2, requesterSlot);
  const term = {
    _id: termId,
    isCurrent: true,
    swapDeadline: new Date('2026-11-02T00:00:00.000Z'),
  };
  const request = {
    _id: '000000000000000000000023',
    requester: requesterId,
    term: termId,
    status: SWAP_STATUSES.OPEN,
    scheduleVersion: requesterSchedule.version,
    desiredGroups: [{ template: 'template-viewer' }],
  };
  const users = [viewerId, requesterId].map((_id) => ({
    _id,
    role: 'STUDENT',
    isActive: true,
    studentProfile: { studentType: 'NORMAL', workflowStatus: 'SCHEDULE_ASSIGNED' },
  }));
  return {
    term,
    request,
    schedules: [viewerSchedule, requesterSchedule],
    slots: [viewerSlot, requesterSlot],
    users,
    receipts: [],
  };
}

function makeQuery(resolve) {
  return {
    populate() {
      return this;
    },
    session: async () => resolve(),
  };
}

function setupCompletionMocks(t, options = {}) {
  const state = makeSwapFixture();
  const calls = { requestUpdate: 0, scheduleUpdate: 0, slotUpdate: 0, workflowUpdate: 0 };
  const transaction = t.mock.method(StudentSchedule.db, 'transaction', async (callback) => {
    if (options.transactionError) throw options.transactionError;
    const before = structuredClone(state);
    try {
      return await callback({ id: 'mock-session' });
    } catch (error) {
      if (options.rollback !== false) {
        state.term = before.term;
        state.request = before.request;
        state.schedules = before.schedules;
        state.slots = before.slots;
        state.users = before.users;
        state.receipts = before.receipts;
      }
      throw error;
    }
  });
  t.mock.method(AcademicTerm, 'findOne', () => makeQuery(() => state.term));
  t.mock.method(SwapRequest, 'findById', () => makeQuery(() => ({ ...state.request })));
  t.mock.method(StudentSchedule, 'findOne', (filter) =>
    makeQuery(() =>
      structuredClone(
        state.schedules.find((schedule) => String(schedule.student) === String(filter.student)),
      ),
    ),
  );
  t.mock.method(StudentSchedule, 'updateOne', async (filter, update) => {
    calls.scheduleUpdate += 1;
    if (options.scheduleUpdateFailAt === calls.scheduleUpdate) return { matchedCount: 0 };
    const schedule = state.schedules.find((row) => String(row._id) === String(filter._id));
    if (
      !schedule ||
      schedule.version !== filter.version ||
      String(schedule.template._id) !== String(filter.template)
    )
      return { matchedCount: 0 };
    schedule.template = update.$set.template;
    schedule.items = update.$set.items;
    schedule.version += update.$inc.version;
    return { matchedCount: 1 };
  });
  t.mock.method(Slot, 'find', () => makeQuery(() => state.slots));
  t.mock.method(Slot, 'updateOne', async (filter, update) => {
    calls.slotUpdate += 1;
    if (options.slotUpdateFailAt === calls.slotUpdate) return { matchedCount: 0 };
    const slot = state.slots.find((row) => String(row._id) === String(filter._id));
    if (
      !slot ||
      slot.assignedCount !== filter.assignedCount ||
      slot.__v !== filter.__v ||
      slot.assignedCount + update.$inc.assignedCount > slot.capacity
    )
      return { matchedCount: 0 };
    slot.assignedCount += update.$inc.assignedCount;
    slot.__v += update.$inc.__v;
    return { matchedCount: 1 };
  });
  t.mock.method(SwapRequest, 'updateOne', async (filter, update) => {
    calls.requestUpdate += 1;
    if (options.casMiss || state.request.status !== filter.status) return { matchedCount: 0 };
    assert.deepEqual(filter, { _id: state.request._id, status: SWAP_STATUSES.OPEN });
    state.request.status = update.$set.status;
    return { matchedCount: 1 };
  });
  t.mock.method(SwapRequest, 'updateMany', async () => ({ matchedCount: 0 }));
  t.mock.method(SwapRequest, 'findOne', ({ requester }) =>
    makeQuery(() => (requester === state.request.requester ? state.request : null)),
  );
  t.mock.method(User, 'findOne', ({ _id }) =>
    makeQuery(() => state.users.find((user) => user._id === _id)),
  );
  t.mock.method(NotificationDelivery, 'updateOne', async ({ eventKey, recipient }) => {
    state.receipts.push({ eventKey, recipient });
  });
  t.mock.method(NotificationDelivery, 'exists', ({ eventKey, recipient }) =>
    makeQuery(() =>
      state.receipts.some(
        (receipt) => receipt.eventKey === eventKey && receipt.recipient === recipient,
      ),
    ),
  );
  t.mock.method(User, 'findById', (id) =>
    makeQuery(() => state.users.find((user) => String(user._id) === String(id))),
  );
  t.mock.method(User, 'updateOne', async (filter, update) => {
    calls.workflowUpdate += 1;
    if (options.workflowFailAt === calls.workflowUpdate) throw new Error('workflow failed');
    const user = state.users.find((row) => String(row._id) === String(filter._id));
    if (!user) return { matchedCount: 0 };
    Object.assign(user.studentProfile, {
      workflowStatus: update.$set['studentProfile.workflowStatus'],
      blockingStep: update.$set['studentProfile.blockingStep'],
    });
    return { matchedCount: 1 };
  });
  return { state, calls, transaction };
}

const normalViewer = {
  _id: viewerId,
  role: 'STUDENT',
  studentProfile: { studentType: 'NORMAL' },
};

test('REQ-36 eligibility requires group, exact subjects, current term, processed schedules, another requester, and Open', () => {
  const state = makeSwapFixture();
  const [viewerSchedule, requesterSchedule] = state.schedules;
  const eligible = () =>
    isSwapRequestEligible(viewerId, viewerSchedule, state.request, requesterSchedule, termId);

  assert.equal(eligible(), true, 'viewer group matches a desired group');
  state.request.desiredGroups = [{ template: 'different-template' }];
  assert.equal(eligible(), false, 'viewer group must be desired');
  state.request.desiredGroups = [{ template: 'template-viewer' }];
  requesterSchedule.items[0].course = { ...requesterSchedule.items[0].course, code: 'MATH 501' };
  assert.equal(eligible(), false, 'course-code sets must match exactly');
  requesterSchedule.items[0].course = viewerSchedule.items[0].course;
  state.request.term = 'other-term';
  assert.equal(eligible(), false, 'request must use the current term');
  state.request.term = termId;
  viewerSchedule.term = 'other-term';
  assert.equal(eligible(), false, 'viewer schedule must use the current term');
  viewerSchedule.term = termId;
  viewerSchedule.processedAt = null;
  assert.equal(eligible(), false, 'viewer schedule must be processed');
  viewerSchedule.processedAt = new Date();
  requesterSchedule.term = 'other-term';
  assert.equal(eligible(), false, 'both schedules must use the current term');
  requesterSchedule.term = termId;
  requesterSchedule.processedAt = null;
  assert.equal(eligible(), false, 'both schedules must be processed');
  requesterSchedule.processedAt = new Date();
  state.request.requester = viewerId;
  assert.equal(eligible(), false, 'viewer cannot see own request');
  state.request.requester = requesterId;
  state.request.status = SWAP_STATUSES.COMPLETED;
  assert.equal(eligible(), false, 'only Open requests qualify');
});

test('REQ-37 atomically exchanges templates and slots, keeps subjects and metadata, and recomputes workflows', async (t) => {
  const { state, calls } = setupCompletionMocks(t);
  const beforeProcessed = state.schedules.map((schedule) => schedule.processedAt);
  const result = await completeSwapRequest(normalViewer, state.request._id, completionNow);

  assert.deepEqual(result, { _id: '000000000000000000000023', status: SWAP_STATUSES.COMPLETED });
  assert.equal(state.request.status, SWAP_STATUSES.COMPLETED);
  assert.deepEqual(
    state.schedules.map((schedule) => schedule.template),
    ['template-requester', 'template-viewer'],
  );
  assert.deepEqual(
    state.schedules.map((schedule) => schedule.version),
    [5, 5],
  );
  assert.deepEqual(
    state.schedules.map((schedule) => schedule.items[0].course),
    ['course-csen-501', 'course-csen-501'],
  );
  assert.deepEqual(
    state.schedules.map((schedule) => schedule.processedAt),
    beforeProcessed,
  );
  assert.deepEqual(
    state.schedules.map((schedule) => schedule.preservedField),
    [`keep-${viewerId}`, `keep-${requesterId}`],
  );
  assert.deepEqual(
    state.slots.map((slot) => slot.assignedCount),
    [1, 1],
  );
  assert.deepEqual(
    state.slots.map((slot) => slot.__v),
    [1, 1],
  );
  assert.deepEqual(
    state.users.map((user) => user.studentProfile.workflowStatus),
    ['SWAP_COMPLETED', 'SWAP_COMPLETED'],
  );
  assert.equal(calls.requestUpdate, 1);
  assert.equal(calls.scheduleUpdate, 2);
  assert.equal(calls.workflowUpdate, 2);
});

test('REQ-37 rejects a passed deadline before claiming the request', async (t) => {
  const { state, calls } = setupCompletionMocks(t);
  state.term.swapDeadline = completionNow;
  await assert.rejects(completeSwapRequest(normalViewer, state.request._id, completionNow), {
    status: 409,
  });
  assert.equal(calls.requestUpdate, 0);
  assert.equal(state.request.status, SWAP_STATUSES.OPEN);
});

test('REQ-37 rejects a non-Open request before claiming it', async (t) => {
  const { state, calls } = setupCompletionMocks(t);
  state.request.status = SWAP_STATUSES.WITHDRAWN;
  await assert.rejects(completeSwapRequest(normalViewer, state.request._id, completionNow), {
    status: 409,
  });
  assert.equal(calls.requestUpdate, 0);
});

test('REQ-37 rejects the request owner', async (t) => {
  const { state, calls } = setupCompletionMocks(t);
  state.request.requester = viewerId;
  await assert.rejects(completeSwapRequest(normalViewer, state.request._id, completionNow), {
    status: 409,
  });
  assert.equal(calls.requestUpdate, 0);
});

test('REQ-37 rejects a request from a different term', async (t) => {
  const { state, calls } = setupCompletionMocks(t);
  state.request.term = 'other-term';
  await assert.rejects(completeSwapRequest(normalViewer, state.request._id, completionNow), {
    status: 409,
  });
  assert.equal(calls.requestUpdate, 0);
});

test('REQ-37 revalidates that the viewer group is desired', async (t) => {
  const { state, calls } = setupCompletionMocks(t);
  state.request.desiredGroups = [{ template: 'other-template' }];
  await assert.rejects(completeSwapRequest(normalViewer, state.request._id, completionNow), {
    status: 409,
  });
  assert.equal(calls.requestUpdate, 0);
});

test('REQ-37 revalidates the exact course-code set', async (t) => {
  const { state, calls } = setupCompletionMocks(t);
  state.schedules[1].items[0].course = {
    ...state.schedules[1].items[0].course,
    code: 'MATH 501',
  };
  await assert.rejects(completeSwapRequest(normalViewer, state.request._id, completionNow), {
    status: 409,
  });
  assert.equal(calls.requestUpdate, 0);
});

test('REQ-37 requires the viewer schedule to remain processed and in the current term', async (t) => {
  for (const [field, value] of [
    ['processedAt', null],
    ['term', 'other-term'],
  ]) {
    await t.test(`${field} revalidation`, async (subtest) => {
      const { state, calls } = setupCompletionMocks(subtest);
      state.schedules[0][field] = value;
      await assert.rejects(completeSwapRequest(normalViewer, state.request._id, completionNow), {
        status: 409,
      });
      assert.equal(calls.requestUpdate, 0);
    });
  }
});

test('REQ-37 requires the requester schedule to remain processed and in the current term', async (t) => {
  for (const [field, value] of [
    ['processedAt', null],
    ['term', 'other-term'],
  ]) {
    await t.test(`${field} revalidation`, async (subtest) => {
      const { state, calls } = setupCompletionMocks(subtest);
      state.schedules[1][field] = value;
      await assert.rejects(completeSwapRequest(normalViewer, state.request._id, completionNow), {
        status: 409,
      });
      assert.equal(calls.requestUpdate, 0);
    });
  }
});

test('REQ-37 a conditional Open-status update admits only the first competing completion', async (t) => {
  const { state, calls } = setupCompletionMocks(t, { rollback: false });
  let requestReads = 0;
  let releaseReads;
  const bothRead = new Promise((resolve) => {
    releaseReads = resolve;
  });
  const findRequest = SwapRequest.findById;
  findRequest.mock.mockImplementation(() => ({
    session: async () => {
      const snapshot = { ...state.request };
      requestReads += 1;
      if (requestReads === 2) releaseReads();
      await bothRead;
      return snapshot;
    },
  }));

  const results = await Promise.allSettled([
    completeSwapRequest(normalViewer, state.request._id, completionNow),
    completeSwapRequest(normalViewer, state.request._id, completionNow),
  ]);
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
  assert.equal(results.filter((result) => result.status === 'rejected').length, 1);
  assert.equal(state.request.status, SWAP_STATUSES.COMPLETED);
  assert.equal(calls.requestUpdate, 2);
  assert.equal(calls.scheduleUpdate, 2);
});

test('REQ-37 capacity failure rolls back the request and earlier slot writes', async (t) => {
  const { state, calls } = setupCompletionMocks(t);
  state.slots[1].capacity = 0;
  const before = structuredClone(state);
  await assert.rejects(completeSwapRequest(normalViewer, state.request._id, completionNow), {
    status: 409,
    message: 'A destination slot cannot accept this schedule swap',
  });
  assert.equal(state.request.status, before.request.status);
  assert.deepEqual(state.slots, before.slots);
  assert.deepEqual(state.schedules, before.schedules);
  assert.ok(calls.slotUpdate >= 1);
});

test('REQ-37 a second schedule write failure rolls back the request and first schedule write', async (t) => {
  const { state } = setupCompletionMocks(t, { scheduleUpdateFailAt: 2 });
  const before = structuredClone(state);
  await assert.rejects(completeSwapRequest(normalViewer, state.request._id, completionNow), {
    status: 409,
    message: 'A student schedule changed during the swap. Refresh and try again',
  });
  assert.equal(state.request.status, before.request.status);
  assert.deepEqual(state.schedules, before.schedules);
  assert.deepEqual(state.slots, before.slots);
});

test('REQ-37 failure in the final workflow recompute rolls back every prior transaction write', async (t) => {
  const { state } = setupCompletionMocks(t, { workflowFailAt: 2 });
  const before = structuredClone(state);
  await assert.rejects(completeSwapRequest(normalViewer, state.request._id, completionNow), {
    message: 'workflow failed',
  });
  assert.deepEqual(state, before);
});

test('REQ-37 reports a lost conditional update as a conflict and writes nothing else', async (t) => {
  const { state, calls } = setupCompletionMocks(t, { casMiss: true });
  await assert.rejects(completeSwapRequest(normalViewer, state.request._id, completionNow), {
    status: 409,
    message: 'This swap request was already completed or closed',
  });
  assert.equal(calls.requestUpdate, 1);
  assert.equal(calls.slotUpdate, 0);
  assert.equal(calls.scheduleUpdate, 0);
});

test('REQ-37 reports an exhausted transient write conflict as a clear retryable conflict', async (t) => {
  const transient = Object.assign(new Error('write conflict'), {
    code: 112,
    codeName: 'WriteConflict',
  });
  setupCompletionMocks(t, { transactionError: transient });
  await assert.rejects(
    completeSwapRequest(normalViewer, '000000000000000000000023', completionNow),
    {
      status: 409,
      message: 'Schedules changed during the swap. Refresh and try again',
    },
  );
});

test('REQ-37 asks the student to refresh when transaction commit outcome is unknown', async (t) => {
  const unknownCommit = Object.assign(new Error('commit outcome unknown'), {
    hasErrorLabel: (label) => label === 'UnknownTransactionCommitResult',
  });
  setupCompletionMocks(t, { transactionError: unknownCommit });
  await assert.rejects(
    completeSwapRequest(normalViewer, '000000000000000000000023', completionNow),
    {
      status: 409,
      message: 'The swap result could not be confirmed. Refresh your schedule before trying again',
    },
  );
});
