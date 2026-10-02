// REQ-2: one-time password email in the Grid & Rail look (AGENTS.md §7).
// Email clients ignore <style> tags and most modern CSS, so everything is inline styles + tables;
// gradients always have a solid background-color fallback (Outlook).
import { OTP_TTL_MINUTES } from '../constants/rules.js';

const INK = '#0B0B12';
const SURFACE = '#F3F3F6';
const LINE = '#E6E6EC';
const MUTED = '#4A4A5E';
const ACCENT = '#6B4BFF';
const SANS = "'Geist','Segoe UI',Arial,sans-serif";
const MONO = "'Geist Mono',Consolas,Menlo,monospace";

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

// The BrandMark as a table: ink tile, 3×2 grid, the top-middle cell live
const cell = (live) =>
  `<td style="width:7px;height:9px;border-radius:2px;background-color:${live ? ACCENT : '#3A3A46'};${live ? 'background-image:linear-gradient(135deg,#7C5CFF,#3B82F6);' : ''}font-size:0;line-height:0">&nbsp;</td>`;
const gap = '<td style="width:3px;font-size:0;line-height:0">&nbsp;</td>';
const logo = `
<table role="presentation" cellpadding="0" cellspacing="0" style="background-color:${INK};border-radius:10px"><tr><td style="padding:8px">
  <table role="presentation" cellpadding="0" cellspacing="0">
    <tr>${cell(false)}${gap}${cell(true)}${gap}${cell(false)}</tr>
    <tr><td colspan="5" style="height:3px;font-size:0;line-height:0">&nbsp;</td></tr>
    <tr>${cell(false)}${gap}${cell(false)}${gap}${cell(false)}</tr>
  </table>
</td></tr></table>`;

export function passwordResetEmail({ firstName, otp }) {
  const heading = firstName ? `Here's your code, ${escapeHtml(firstName)}.` : "Here's your code.";
  const digits = otp
    .split('')
    .map(
      (d) =>
        `<td style="width:44px;height:54px;background-color:#FFFFFF;border:1px solid ${LINE};border-radius:12px;text-align:center;font-size:26px;font-weight:600;color:${INK};font-family:${MONO}">${d}</td>`,
    )
    .join('<td style="width:8px"></td>');

  const html = `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${SURFACE};padding:36px 12px;font-family:${SANS}">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:480px">
      <tr><td style="padding:0 4px 18px">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td>${logo}</td>
          <td style="padding-left:10px;font-size:19px;font-weight:700;letter-spacing:-0.6px;color:${INK}">Advisa</td>
        </tr></table>
      </td></tr>
      <tr><td style="background-color:#FFFFFF;border:1px solid ${LINE};border-radius:22px;padding:30px 24px">
        <p style="margin:0 0 6px;font-family:${MONO};font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${MUTED}">Password reset</p>
        <p style="margin:0 0 14px;font-size:24px;line-height:30px;font-weight:600;letter-spacing:-0.6px;color:${INK}">${heading}</p>
        <p style="margin:0 0 24px;font-size:15px;line-height:23px;color:${MUTED}">Enter it on the reset page to choose a new password. It expires in <strong style="color:${INK}">${OTP_TTL_MINUTES} minutes</strong> and works once.</p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto 26px"><tr>${digits}</tr></table>
        <p style="margin:0;padding-top:18px;border-top:1px solid ${LINE};font-size:13px;line-height:20px;color:${MUTED}">Didn't ask for this? Ignore this email and your password stays the same. Never share this code: Advisa staff will never ask for it.</p>
      </td></tr>
      <tr><td align="center" style="padding:18px 4px 0;font-family:${MONO};font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#8A8AA0">Advising, simplified. · GUC MET</td></tr>
    </table>
  </td></tr>
</table>`;

  const text = `Hi ${firstName || 'there'}, your Advisa password reset code is ${otp}. It expires in ${OTP_TTL_MINUTES} minutes and works once. If you didn't request this, ignore this email.`;

  return { subject: `${otp} is your Advisa password reset code`, html, text };
}
