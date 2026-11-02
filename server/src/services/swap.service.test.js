import assert from 'node:assert/strict';
import test from 'node:test';
import { SWAP_STATUSES } from '../constants/enums.js';
import { SwapRequest } from '../models/SwapRequest.js';
import { AppError } from '../utils/AppError.js';
import { ensureBeforeSwapDeadline, requestStatusForRead } from './swap.service.js';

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
