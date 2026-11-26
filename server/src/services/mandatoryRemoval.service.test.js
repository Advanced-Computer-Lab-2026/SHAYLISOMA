import assert from 'node:assert/strict';
import test from 'node:test';
import {
  mandatoryCandidateForRequest,
  submitMandatoryRemovalRequest,
} from './mandatoryRemoval.service.js';

test('REQ-64 only accepts courses returned by the server mandatory-course calculation', () => {
  const mandatory = [{ course: { _id: 'course-1', code: 'CSEN 301' } }];
  assert.equal(mandatoryCandidateForRequest(mandatory, 'course-1'), mandatory[0]);
  assert.throws(() => mandatoryCandidateForRequest(mandatory, 'course-2'), /currently mandatory/);
});

test('REQ-64 refuses a non-Advisor before accessing student or course data', async () => {
  await assert.rejects(
    submitMandatoryRemovalRequest({ role: 'STUDENT' }, {}),
    /Only Advisors in the advising system/,
  );
  await assert.rejects(
    submitMandatoryRemovalRequest(
      { role: 'ADVISOR', advisorProfile: { isInAdvisingSystem: false } },
      {},
    ),
    /Only Advisors in the advising system/,
  );
});
