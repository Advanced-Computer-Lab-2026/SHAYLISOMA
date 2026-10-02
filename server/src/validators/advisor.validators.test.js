import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addAdvisorSchema,
  listAdvisorsQuery,
  lookupAdvisorQuery,
  removeAdvisorSchema,
} from './advisor.validators.js';

test('REQ-12 removal rejects account, profile, and history changes', () => {
  assert.equal(removeAdvisorSchema.safeParse({}).success, true);
  for (const body of [
    { isActive: false },
    { advisorProfile: { isInAdvisingSystem: false } },
    { removedAt: '2026-10-02' },
    { assignedAdvisor: null },
  ]) {
    assert.equal(removeAdvisorSchema.safeParse(body).success, false);
  }
});

test('REQ-11 normalizes advisor emails and rejects non-staff or malformed addresses', () => {
  assert.deepEqual(lookupAdvisorQuery.parse({ email: ' Advisor4.Demo@GUC.EDU.EG ' }), {
    email: 'advisor4.demo@guc.edu.eg',
  });
  for (const email of ['', 'invalid', 'student@student.guc.edu.eg', 'advisor@gmail.com']) {
    assert.equal(lookupAdvisorQuery.safeParse({ email }).success, false);
  }
  assert.equal(lookupAdvisorQuery.safeParse({}).success, false);
});

test('REQ-11 accepts bounded pagination and rejects fields outside the action', () => {
  assert.deepEqual(listAdvisorsQuery.parse({ page: '2', limit: '20' }), { page: 2, limit: 20 });
  assert.equal(listAdvisorsQuery.safeParse({ limit: '101' }).success, false);
  assert.equal(addAdvisorSchema.safeParse({}).success, true);
  for (const body of [{ isActive: true }, { role: 'ADVISOR' }, { addedAt: '2026-10-02' }]) {
    assert.equal(addAdvisorSchema.safeParse(body).success, false);
  }
});
