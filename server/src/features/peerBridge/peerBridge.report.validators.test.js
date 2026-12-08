import test from 'node:test';
import assert from 'node:assert/strict';
import { tutoringReportQuerySchema } from './peerBridge.report.validators.js';
import { cairoEndOfDay, cairoStartOfDay } from './peerBridge.report.dates.js';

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

test('converts report date boundaries to inclusive Africa/Cairo days across standard and daylight time', () => {
  assert.equal(cairoStartOfDay('2026-01-01').toISOString(), '2025-12-31T22:00:00.000Z');
  assert.equal(cairoEndOfDay('2026-01-01').toISOString(), '2026-01-01T21:59:59.999Z');
  assert.equal(cairoStartOfDay('2026-07-01').toISOString(), '2026-06-30T21:00:00.000Z');
  assert.equal(cairoEndOfDay('2026-07-01').toISOString(), '2026-07-01T20:59:59.999Z');
});
