import assert from 'node:assert/strict';
import test from 'node:test';
import { AdvisorEmail } from '../../models/AdvisorEmail.js';
import { advisorEmailsSeeder } from './advisorEmails.js';

test('REQ-13 seed creates labelled received emails without changing Advisor accounts', async (t) => {
  const advisors = [true, false].map((isInAdvisingSystem, index) => ({
    _id: `00000000000000000000000${index + 1}`,
    fullName: `Advisor ${index}`,
    email: `advisor${index}@guc.edu.eg`,
    advisorProfile: { isInAdvisingSystem },
  }));
  const before = structuredClone(advisors);
  const create = t.mock.method(AdvisorEmail, 'create', async (docs) => docs);
  await advisorEmailsSeeder.run({ users: { advisors } });
  const docs = create.mock.calls[0].arguments[0];
  assert.equal(docs.length, 5);
  for (const advisor of advisors) {
    const emails = docs.filter((email) => email.advisor === advisor._id);
    assert.ok(
      emails.every(
        (email) => email.recipientEmail === advisor.email && email.text.startsWith('[Demo email]'),
      ),
    );
    assert.match(
      emails.at(-1).subject,
      advisor.advisorProfile.isInAdvisingSystem ? /added to/ : /removed from/,
    );
    assert.ok(emails[0].createdAt < emails.at(-1).createdAt);
  }
  assert.deepEqual(advisors, before);
});
