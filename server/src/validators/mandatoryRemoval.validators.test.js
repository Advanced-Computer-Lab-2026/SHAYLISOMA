import assert from 'node:assert/strict';
import test from 'node:test';
import { createMandatoryRemovalRequestSchema } from './mandatoryRemoval.validators.js';

const validRequest = {
  studentId: '64a000000000000000000001',
  courseId: '64a000000000000000000002',
  reason: 'The student is eligible for a course deferral.',
};

test('REQ-64 accepts a student, course and non-empty reason', () => {
  assert.equal(createMandatoryRemovalRequestSchema.safeParse(validRequest).success, true);
});

test('REQ-64 rejects blank reasons, malformed IDs and client-supplied status', () => {
  assert.equal(
    createMandatoryRemovalRequestSchema.safeParse({ ...validRequest, reason: '  ' }).success,
    false,
  );
  assert.equal(
    createMandatoryRemovalRequestSchema.safeParse({ ...validRequest, courseId: 'not-an-id' })
      .success,
    false,
  );
  assert.equal(
    createMandatoryRemovalRequestSchema.safeParse({ ...validRequest, status: 'APPROVED' }).success,
    false,
  );
});
