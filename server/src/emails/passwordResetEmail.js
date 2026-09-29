// REQ-2: one-time password email. Inline styles only: email clients ignore <style> tags.
import { OTP_TTL_MINUTES } from '../constants/rules.js';

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

export function passwordResetEmail({ firstName, otp }) {
  const name = escapeHtml(firstName || 'there');
  const digits = otp
    .split('')
    .map(
      (d) =>
        `<td style="width:44px;height:52px;background:#EEF3F9;border-radius:10px;text-align:center;font-size:24px;font-weight:700;color:#1E3A5F;font-family:Segoe UI,Arial,sans-serif">${d}</td>`,
    )
    .join('<td style="width:8px"></td>');

  const html = `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F8FB;padding:32px 12px;font-family:Segoe UI,Arial,sans-serif">
  <tr><td align="center">
    <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:14px;overflow:hidden">
      <tr><td style="background:linear-gradient(135deg,#1E3A5F,#2F5F99 55%,#0F766E);background-color:#1E3A5F;padding:22px 28px;color:#FFFFFF;font-size:20px;font-weight:700">Advisa</td></tr>
      <tr><td style="padding:28px">
        <p style="margin:0 0 12px;font-size:16px;color:#111827">Hi ${name},</p>
        <p style="margin:0 0 20px;font-size:15px;line-height:22px;color:#4B5563">Use this code to reset your Advisa password. It expires in <strong>${OTP_TTL_MINUTES} minutes</strong> and can only be used once.</p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto 20px"><tr>${digits}</tr></table>
        <p style="margin:0;font-size:13px;line-height:20px;color:#6B7280">If you didn't ask to reset your password, you can ignore this email. Your password won't change.</p>
      </td></tr>
    </table>
  </td></tr>
</table>`;

  const text = `Hi ${firstName || 'there'}, your Advisa password reset code is ${otp}. It expires in ${OTP_TTL_MINUTES} minutes. If you didn't request this, ignore this email.`;

  return { subject: `${otp} is your Advisa password reset code`, html, text };
}
