// The ONLY way the app sends email (AGENTS.md §5.2). Used by Req 2 (OTP) and Req 13 (advisor emails).
//
//   await sendEmail({ to: user.email, subject: 'Your code', html, text });
//
// • SMTP_HOST empty      → emails are printed in the server terminal instead of sent (dev default).
// • EMAIL_OVERRIDE_TO set → every email goes to that inbox, with the real recipient in the subject.
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

const smtpConfigured = Boolean(env.SMTP_HOST);

const transporter = smtpConfigured
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    })
  : null;

const FROM =
  env.EMAIL_FROM ??
  (env.SMTP_USER ? `Advisa <${env.SMTP_USER}>` : 'Advisa <no-reply@advisa.local>');

export async function sendEmail({ to, subject, html, text }) {
  const recipient = env.EMAIL_OVERRIDE_TO ?? to;
  const finalSubject = env.EMAIL_OVERRIDE_TO ? `[to: ${to}] ${subject}` : subject;

  if (!transporter) {
    console.info(
      `\n📧 Email (not sent: SMTP_HOST is empty)\n   To: ${recipient}\n   Subject: ${finalSubject}\n   ${text ?? '(html only)'}\n`,
    );
    return { delivered: false };
  }

  await transporter.sendMail({ from: FROM, to: recipient, subject: finalSubject, html, text });
  return { delivered: true };
}
