import test from 'node:test';
import assert from 'node:assert/strict';
import { tutoringReportQuerySchema } from './peerBridge.report.validators.js';

test('accepts optional date range and Mongo ids for tutoring reports', () => {
  const result = tutoringReportQuerySchema.safeParse({
    from: '2026-01-01',
    to: '2026-12-31',
    courseId: '507f1f77bcf86cd799439011',
    tutorId: '507f1f77bcf86cd799439012',
  });

  assert.equal(result.success, true);
});

test('rejects reversed date ranges and malformed report filter ids', () => {
  assert.equal(
    tutoringReportQuerySchema.safeParse({ from: '2026-12-31', to: '2026-01-01' }).success,
    false,
  );
  assert.equal(tutoringReportQuerySchema.safeParse({ courseId: 'bad' }).success, false);
  assert.equal(tutoringReportQuerySchema.safeParse({ tutorId: 'bad' }).success, false);
});
