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
import { tutorProfileSchema } from './peerBridge.profile.validators.js';
import { matchQuerySchema } from './peerBridge.recommendation.validators.js';
import { transactionsUnavailable } from './peerBridge.session.service.js';
import { PeerBridgeFeedback } from './models/PeerBridgeFeedback.js';

test('PeerBridge session status flow exposes only the agreed transitions', () => {
  assert.deepEqual(Object.keys(SESSION_TRANSITIONS), [
    'accept',
    'decline',
    'studentCancel',
    'tutorCancel',
    'complete',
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
});

test('valid tutoring session transitions update the session status', () => {
  for (const [action, initial, expected] of [
    ['accept', 'PENDING', 'ACCEPTED'],
    ['decline', 'PENDING', 'DECLINED'],
    ['studentCancel', 'PENDING', 'CANCELLED'],
    ['studentCancel', 'ACCEPTED', 'CANCELLED'],
    ['tutorCancel', 'ACCEPTED', 'CANCELLED'],
    ['complete', 'ACCEPTED', 'COMPLETED'],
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
  assert.equal(createSessionSchema.safeParse({ ...valid, duration: 90 }).success, true);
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
    rescheduleSessionSchema.safeParse({ startsAtOptions: [valid.startsAt], duration: 30 }).success,
    true,
  );
  assert.equal(
    rescheduleSessionSchema.safeParse({ startsAtOptions: [valid.startsAt], duration: 90 }).success,
    true,
  );
  assert.equal(
    rescheduleSessionSchema.safeParse({ startsAtOptions: [valid.startsAt], duration: 45 }).success,
    false,
  );
  assert.equal(
    rescheduleSessionSchema.safeParse({ startsAtOptions: [], duration: 30 }).success,
    false,
  );
  assert.equal(
    rescheduleSessionSchema.safeParse({
      startsAtOptions: Array.from({ length: 6 }, (_, index) => `2030-01-01T${String(10 + index).padStart(2, '0')}:00:00.000Z`),
      duration: 30,
    }).success,
    false,
  );
});

test('90-minute tutor availability and matching duration are accepted', () => {
  const courseId = '0123456789abcdef01234567';
  assert.equal(
    tutorProfileSchema.safeParse({
      preferredCourses: [courseId],
      availability: [{ day: 'SAT', startTime: '09:00', duration: 90 }],
    }).success,
    true,
  );
  assert.equal(matchQuerySchema.safeParse({ courseId, duration: 90 }).success, true);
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

test('feedback is limited to each participant and only after the scheduled end time', () => {
  const session = {
    student: 'student-id',
    tutor: 'tutor-id',
    status: 'COMPLETED',
    endsAt: new Date(Date.now() - 60_000),
  };
  assert.equal(assertFeedbackAllowed(session, 'student-id'), 'STUDENT');
  assert.equal(assertFeedbackAllowed(session, 'tutor-id'), 'TUTOR');
  assert.throws(
    () => assertFeedbackAllowed({ ...session, status: 'ACCEPTED' }, 'student-id'),
    (error) => error instanceof AppError && error.status === 409,
  );
  assert.throws(
    () => assertFeedbackAllowed({ ...session, endsAt: new Date(Date.now() + 60_000) }, 'student-id'),
    (error) => error instanceof AppError && error.status === 409 && /after the scheduled session end time/.test(error.message),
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
