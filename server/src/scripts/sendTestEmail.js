// Checks the email setup by sending a sample password-reset email.
//   npm run email:test -- you@example.com
// Without an address it uses EMAIL_OVERRIDE_TO, then SMTP_USER.
import { env } from '../config/env.js';
import { passwordResetEmail } from '../emails/passwordResetEmail.js';
import { checkEmailSetup, explainEmailError, sendEmail } from '../utils/email.js';

const to = process.argv[2] ?? env.EMAIL_OVERRIDE_TO ?? env.SMTP_USER;

if (!env.SMTP_HOST) {
  console.error(
    '❌ SMTP_HOST is empty in server/.env, so emails are only printed. Fill in the Email section first (README → Email).',
  );
  process.exit(1);
}
if (!to) {
  console.error('❌ Say where to send it: npm run email:test -- you@example.com');
  process.exit(1);
}
if (!(await checkEmailSetup())) process.exit(1);

try {
  const email = passwordResetEmail({ otp: '123456' });
  const { recipient } = await sendEmail({ to, ...email, subject: `[Test] ${email.subject}` });
  console.info(`✅ Test email sent to ${recipient}. Check the inbox (and Spam the first time).`);
} catch (error) {
  console.error(`❌ Sending failed: ${explainEmailError(error)}`);
  process.exit(1);
}
