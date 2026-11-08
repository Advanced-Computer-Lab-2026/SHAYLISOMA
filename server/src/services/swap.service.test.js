import assert from 'node:assert/strict';
import test from 'node:test';
import { SWAP_STATUSES } from '../constants/enums.js';
import { SwapRequest } from '../models/SwapRequest.js';
import { AppError } from '../utils/AppError.js';
import {
  eligibleSwapGroupForResponse,
  ensureBeforeSwapDeadline,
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
