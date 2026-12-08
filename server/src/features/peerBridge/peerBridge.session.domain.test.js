import test from 'node:test';
import assert from 'node:assert/strict';
import { AppError } from '../../utils/AppError.js';
import {
  assertAssignedAdvisor,
  assertFeedbackAllowed,
  SESSION_TRANSITIONS,
  transitionSession,
} from './peerBridge.session.domain.js';
import { createSessionSchema, rescheduleSessionSchema } from './peerBridge.session.validators.js';
import { transactionsUnavailable } from './peerBridge.session.service.js';
import { PeerBridgeFeedback } from './models/PeerBridgeFeedback.js';

test('PeerBridge session status flow exposes only the agreed transitions', () => {
  assert.deepEqual(Object.keys(SESSION_TRANSITIONS), [
    'accept',
    'decline',
    'studentCancel',
    'tutorCancel',
    'complete',
    'reschedule',
  ]);
  assert.deepEqual(SESSION_TRANSITIONS.accept, {
    from: ['PENDING'],
    to: 'ACCEPTED',
    label: 'accepted',
  });
  assert.deepEqual(SESSION_TRANSITIONS.decline, {
    from: ['PENDING'],
    to: 'DECLINED',
    label: 'declined',
  });
  assert.deepEqual(SESSION_TRANSITIONS.studentCancel.from, ['PENDING', 'ACCEPTED']);
  assert.deepEqual(SESSION_TRANSITIONS.tutorCancel.from, ['ACCEPTED']);
  assert.deepEqual(SESSION_TRANSITIONS.complete, {
    from: ['ACCEPTED'],
    to: 'COMPLETED',
    label: 'completed',
  });
  assert.deepEqual(SESSION_TRANSITIONS.reschedule, {
    from: ['PENDING', 'ACCEPTED'],
    to: 'PENDING',
    label: 'rescheduled',
  });
});

test('valid tutoring session transitions update the session status', () => {
  for (const [action, initial, expected] of [
    ['accept', 'PENDING', 'ACCEPTED'],
    ['decline', 'PENDING', 'DECLINED'],
    ['studentCancel', 'PENDING', 'CANCELLED'],
    ['studentCancel', 'ACCEPTED', 'CANCELLED'],
    ['tutorCancel', 'ACCEPTED', 'CANCELLED'],
    ['complete', 'ACCEPTED', 'COMPLETED'],
    ['reschedule', 'PENDING', 'PENDING'],
    ['reschedule', 'ACCEPTED', 'PENDING'],
  ]) {
    const session = { status: initial };
    assert.equal(transitionSession(session, action).status, expected);
  }
});

test('invalid tutoring session transitions return a clear conflict error', () => {
  for (const [action, status] of [
    ['accept', 'COMPLETED'],
    ['decline', 'ACCEPTED'],
    ['studentCancel', 'DECLINED'],
    ['tutorCancel', 'PENDING'],
    ['complete', 'PENDING'],
    ['reschedule', 'CANCELLED'],
  ]) {
    assert.throws(
      () => transitionSession({ status }, action),
      (error) =>
        error instanceof AppError && error.status === 409 && /cannot be/.test(error.message),
    );
  }
});

test('session request validators accept valid mode data and reject unsupported durations', () => {
  const valid = {
    tutorId: '0123456789abcdef01234567',
    courseId: 'abcdef0123456789abcdef01',
    startsAt: '2030-01-01T12:00:00.000Z',
    duration: 30,
    mode: 'ONLINE',
    meetingLink: 'https://meet.example.test/session',
  };
  assert.equal(createSessionSchema.safeParse(valid).success, true);
  assert.equal(createSessionSchema.safeParse({ ...valid, duration: 45 }).success, false);
  assert.equal(createSessionSchema.safeParse({ ...valid, meetingLink: '' }).success, false);
  assert.equal(
    createSessionSchema.safeParse({
      ...valid,
      mode: 'IN_PERSON',
      meetingLink: '',
      location: 'Library',
    }).success,
    true,
  );
  assert.equal(
    rescheduleSessionSchema.safeParse({ startsAt: valid.startsAt, duration: 45 }).success,
    false,
  );
});

test('standalone Mongo transaction errors select the PeerBridge reservation fallback', () => {
  assert.equal(transactionsUnavailable({ code: 20, message: 'Transaction not supported' }), true);
  assert.equal(
    transactionsUnavailable({
      codeName: 'IllegalOperation',
      message: 'Transaction numbers are only allowed on a replica set member or mongos',
    }),
    true,
  );
  assert.equal(transactionsUnavailable({ code: 11000, message: 'duplicate key' }), false);
});

test('feedback is limited to each participant and only after completion', () => {
  const session = { student: 'student-id', tutor: 'tutor-id', status: 'COMPLETED' };
  assert.equal(assertFeedbackAllowed(session, 'student-id'), 'STUDENT');
  assert.equal(assertFeedbackAllowed(session, 'tutor-id'), 'TUTOR');
  assert.throws(
    () => assertFeedbackAllowed({ ...session, status: 'ACCEPTED' }, 'student-id'),
    (error) => error instanceof AppError && error.status === 409,
  );
  assert.throws(
    () => assertFeedbackAllowed(session, 'another-student'),
    (error) => error instanceof AppError && error.status === 403,
  );
  assert.ok(
    PeerBridgeFeedback.schema
      .indexes()
      .some(
        ([fields, options]) => fields.session === 1 && fields.submittedBy === 1 && options.unique,
      ),
  );
});

test('Advisor recommendations require the current assigned Advisor', () => {
  const student = { studentProfile: { assignedAdvisor: 'advisor-1' } };
  assert.equal(assertAssignedAdvisor(student, 'advisor-1'), true);
  assert.throws(
    () => assertAssignedAdvisor(student, 'advisor-2'),
    (error) => error instanceof AppError && error.status === 403,
  );
});
