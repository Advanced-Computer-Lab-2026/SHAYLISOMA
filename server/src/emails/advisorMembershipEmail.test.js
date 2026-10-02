import assert from 'node:assert/strict';
import test from 'node:test';
import { advisorMembershipEmail } from './advisorMembershipEmail.js';

test('REQ-13 template includes both membership outcomes and plain text', () => {
  for (const isInAdvisingSystem of [true, false]) {
    const mail = advisorMembershipEmail({ fullName: 'Mona Hassan', isInAdvisingSystem });
    const action = isInAdvisingSystem ? 'added to' : 'removed from';
    assert.ok(mail.subject.includes(action));
    assert.ok(mail.html.includes(action));
    assert.ok(mail.text.includes(action));
    assert.ok(mail.text.includes('Mona Hassan'));
  }
});

test('REQ-13 escapes names in HTML without changing the plain-text name', () => {
  const fullName = '<script>alert("name")</script> & Test';
  const mail = advisorMembershipEmail({ fullName, isInAdvisingSystem: true });
  assert.equal(mail.html.includes('<script>'), false);
  assert.ok(mail.html.includes('&lt;script&gt;'));
  assert.ok(mail.html.includes('&amp; Test'));
  assert.ok(mail.text.includes(fullName));
});
