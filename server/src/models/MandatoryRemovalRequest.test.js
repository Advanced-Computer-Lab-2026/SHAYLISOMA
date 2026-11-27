import assert from 'node:assert/strict';
import test from 'node:test';
import { MandatoryRemovalRequest } from './MandatoryRemovalRequest.js';

test('REQ-64 request defaults to pending and records its submission time', () => {
  const request = new MandatoryRemovalRequest({
    student: '64a000000000000000000001',
    course: '64a000000000000000000002',
    advisor: '64a000000000000000000003',
    reason: 'A supported reason for review.',
  });
  assert.equal(request.status, 'PENDING');
  assert.ok(request.submittedAt instanceof Date);
  assert.equal(request.version, 1);
});

test('REQ-64 request requires the student, course, Advisor and reason', async () => {
  await assert.rejects(new MandatoryRemovalRequest().validate(), /student/);
});
