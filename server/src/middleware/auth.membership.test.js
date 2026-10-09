import assert from 'node:assert/strict';
import test from 'node:test';
import { requireAdvisingMember } from './auth.js';

// REQ-12: a removed Advisor keeps the account but loses advising data; other roles pass
test('REQ-12 requireAdvisingMember blocks advisors outside the advising system only', () => {
  const run = (user) => {
    let passed = false;
    requireAdvisingMember({ user }, {}, () => {
      passed = true;
    });
    return passed;
  };
  assert.equal(run({ role: 'ADVISOR', advisorProfile: { isInAdvisingSystem: true } }), true);
  assert.equal(run({ role: 'COORDINATOR' }), true);
  assert.throws(() => run({ role: 'ADVISOR', advisorProfile: { isInAdvisingSystem: false } }), {
    status: 403,
  });
  assert.throws(() => run({ role: 'ADVISOR' }), { status: 403 });
});
