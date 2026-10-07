import assert from 'node:assert/strict';
import test from 'node:test';

import { transcriptQuerySchema } from './transcript.validators.js';

test('REQ-55 accepts a valid academic year', () => {
  const result = transcriptQuerySchema.safeParse({
    academicYear: '2026/2027',
  });

  assert.equal(result.success, true);
});

test('REQ-55 accepts an empty query', () => {
  const result = transcriptQuerySchema.safeParse({});

  assert.equal(result.success, true);
});

test('REQ-55 rejects academic years with the wrong format', () => {
  const invalidValues = ['2026-2027', '26/27', '2026', '2026/2027/2028'];

  for (const academicYear of invalidValues) {
    const result = transcriptQuerySchema.safeParse({ academicYear });

    assert.equal(result.success, false);
  }
});

test('REQ-55 rejects unknown query fields', () => {
  const result = transcriptQuerySchema.safeParse({
    academicYear: '2026/2027',
    unexpected: 'value',
  });

  assert.equal(result.success, false);
});