// The ONLY way the app sends email (AGENTS.md §5.2). Used by Req 2 (OTP) and Req 13 (advisor emails).
//
//   await sendEmail({ to: user.email, subject: 'Your code', html, text });
//
// • SMTP_HOST empty      → emails are printed in the server terminal instead of sent (dev default).
// • EMAIL_OVERRIDE_TO set → every email goes to that inbox, with the real recipient in the subject,
//   except emails to EMAIL_REAL_RECIPIENTS (comma-separated real inboxes), which go to them directly.
// • Check the setup any time: `npm run email:test -- you@example.com` (README → Email).
import nodemailer from 'nodemailer';
import { isDelegatorEvaluationEmail } from './delegatorEvaluationIdentity.js';
import { env } from '../config/env.js';

const smtpConfigured = Boolean(env.SMTP_HOST);

const transporter = smtpConfigured
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
      // Fail fast: a blocked mail port must not keep "Send code" spinning for minutes
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    })
  : null;

// Real inboxes that receive their own emails even while EMAIL_OVERRIDE_TO redirects the rest
const realRecipients = new Set(
  (env.EMAIL_REAL_RECIPIENTS ?? '')
    .split(',')
    .map((address) => address.trim().toLowerCase())
    .filter(Boolean),
);

const FROM =
  env.EMAIL_FROM ??
  (env.SMTP_USER ? `Advisa <${env.SMTP_USER}>` : 'Advisa <no-reply@advisa.local>');

/** Turns a nodemailer error into the next step a developer can act on. */
export function explainEmailError(error) {
  switch (error.code) {
    case 'EAUTH':
      return 'The mail server refused the login. SMTP_USER must be the full Gmail address and SMTP_PASS a 16-character App Password (not the normal Gmail password), with 2-Step Verification on. Also check you saved server/.env.';
    case 'EDNS':
    case 'ENOTFOUND':
      return `SMTP_HOST "${env.SMTP_HOST}" can't be found. For Gmail use smtp.gmail.com.`;
    case 'ETIMEDOUT':
    case 'ECONNECTION':
    case 'ECONNREFUSED':
    case 'ESOCKET':
      return `Can't reach ${env.SMTP_HOST}:${env.SMTP_PORT}. Check SMTP_PORT (Gmail: 465), or try another network: some Wi-Fi networks block mail ports.`;
    default:
      return error.message;
  }
}

/** Logged when the server starts, so everyone knows whether emails are really being sent. */
export async function checkEmailSetup() {
  if (!transporter) {
    console.info('📧 Email: SMTP_HOST is empty, so emails are printed in this terminal');
    return false;
  }
  try {
    await transporter.verify();
    const exceptions = realRecipients.size ? ` (except ${[...realRecipients].join(', ')})` : '';
    const redirect = env.EMAIL_OVERRIDE_TO
      ? `, every email goes to ${env.EMAIL_OVERRIDE_TO}${exceptions}`
      : '';
    console.info(`📧 Email: sending through ${env.SMTP_HOST} as ${env.SMTP_USER}${redirect}`);
    return true;
  } catch (error) {
    console.warn(`⚠️  Email is set up but not working: ${explainEmailError(error)}`);
    return false;
  }
}

export async function sendEmail({ to, subject, html, text }) {
  if (isDelegatorEvaluationEmail(to)) return { delivered: false, recipient: to };
  const redirected = Boolean(env.EMAIL_OVERRIDE_TO) && !realRecipients.has(to.toLowerCase());
  const recipient = redirected ? env.EMAIL_OVERRIDE_TO : to;
  const finalSubject = redirected ? `[to: ${to}] ${subject}` : subject;

  if (!transporter) {
    console.info(
      `\n📧 Email (not sent: SMTP_HOST is empty)\n   To: ${recipient}\n   Subject: ${finalSubject}\n   ${text ?? '(html only)'}\n`,
    );
    return { delivered: false, recipient };
  }

  await transporter.sendMail({ from: FROM, to: recipient, subject: finalSubject, html, text });
  return { delivered: true, recipient };
}
