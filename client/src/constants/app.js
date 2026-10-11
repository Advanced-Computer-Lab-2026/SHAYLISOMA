export const APP_NAME = 'Advisa';
export const APP_TAGLINE = 'Advising, simplified.';
export const TIMEZONE = 'Africa/Cairo';
// GUC's email system (Outlook on the web); email buttons open a drafted message there
export const GUC_MAIL_URL = 'https://mail.guc.edu.eg';

// Must match server/src/constants/rules.js
export const STAFF_EMAIL_DOMAIN = '@guc.edu.eg';
export const STUDENT_EMAIL_DOMAIN = '@student.guc.edu.eg';
export const isGucEmail = (email) => {
  const value = String(email).trim().toLowerCase();
  return value.endsWith(STUDENT_EMAIL_DOMAIN) || value.endsWith(STAFF_EMAIL_DOMAIN);
};

export const DAY_SLOTS = [
  { index: 1, startTime: '08:15', endTime: '09:45' },
  { index: 2, startTime: '10:00', endTime: '11:30' },
  { index: 3, startTime: '11:45', endTime: '13:15' },
  { index: 4, startTime: '13:45', endTime: '15:15' },
  { index: 5, startTime: '15:45', endTime: '17:15' },
];
