import assert from 'node:assert/strict';
import test from 'node:test';
import nodemailer from 'nodemailer';

// A fake transport validates shared email routing without contacting any SMTP server.
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1/req13-tests-unused';
process.env.JWT_SECRET = 'req13-test-only-secret-with-at-least-32-characters';
process.env.SMTP_HOST = 'smtp.example.test';
process.env.SMTP_PORT = '587';
process.env.SMTP_USER = '';
process.env.SMTP_PASS = '';
process.env.EMAIL_FROM = 'demo@example.test';
process.env.EMAIL_OVERRIDE_TO = 'demo-inbox@example.test';

test('REQ-13 uses the shared SMTP utility and preserves EMAIL_OVERRIDE_TO routing', async (t) => {
  const sent = [];
  const createTransport = t.mock.method(nodemailer, 'createTransport', () => ({
    sendMail: async (mail) => {
      sent.push(mail);
    },
  }));
  const { sendEmail } = await import('../utils/email.js');
  const { advisorMembershipEmail } = await import('../emails/advisorMembershipEmail.js');
  const email = advisorMembershipEmail({ fullName: 'Mona Hassan', isInAdvisingSystem: true });
  const result = await sendEmail({ to: 'advisor.demo@guc.edu.eg', ...email });
  assert.equal(result.delivered, true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'demo-inbox@example.test');
  assert.equal(sent[0].subject, `[to: advisor.demo@guc.edu.eg] ${email.subject}`);
  assert.equal(sent[0].text, email.text);
  assert.equal(sent[0].html, email.html);
  assert.equal(createTransport.mock.calls[0].arguments[0].host, 'smtp.example.test');
});
