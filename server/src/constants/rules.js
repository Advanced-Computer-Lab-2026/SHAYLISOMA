// Business rules from the requirements sheet (AGENTS.md §6.2). Cite the requirement when you use one.
import { ROLES } from './enums.js';

export const TIMEZONE = 'Africa/Cairo';

// Sheet says XX-XXXX but its own example is 64-12345, so accept 4 or 5 digits.
export const STUDENT_ID_REGEX = /^\d{2}-\d{4,5}$/;
export const COURSE_CODE_REGEX = /^[A-Z]{2,5} \d{3,4}$/; // "CSEN 301", "HUMA 1001"
export const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/; // "08:15"
export const ACADEMIC_YEAR_REGEX = /^(\d{4})\/(\d{4})$/; // "2026/2027"

export const STAFF_EMAIL_DOMAIN = '@guc.edu.eg';
export const STUDENT_EMAIL_DOMAIN = '@student.guc.edu.eg';

/** Req 1: students use @student.guc.edu.eg, everyone else @guc.edu.eg */
export function emailDomainForRole(role) {
  return role === ROLES.STUDENT ? STUDENT_EMAIL_DOMAIN : STAFF_EMAIL_DOMAIN;
}

export function isGucEmail(email) {
  const value = String(email).toLowerCase();
  return value.endsWith(STUDENT_EMAIL_DOMAIN) || value.endsWith(STAFF_EMAIL_DOMAIN);
}

// --- credit hours (Req 59, 83) ---
export const MAX_TOTAL_CREDIT_HOURS = 34;
export const CREDIT_HOUR_ALLOWANCE = [
  { fromSemester: 3, toSemester: 4, hours: 34 },
  { fromSemester: 5, toSemester: 6, hours: 30 },
  { fromSemester: 7, toSemester: 7, hours: 28 },
  { fromSemester: 8, toSemester: Infinity, hours: 24 },
];
// GUC scale: 0.7 is the best grade and 5.0 is a fail. Probation = GPA >= 3.70 (lower is better!)
export const PROBATION_GPA_THRESHOLD = 3.7;
export const PROBATION_HOURS_FACTOR = 0.75; // 25% fewer hours, rounded UP

/** Standard allowance for a semester, reduced for probation students (Req 59). */
export function creditHourAllowance(currentSemester, isOnProbation = false) {
  const band = CREDIT_HOUR_ALLOWANCE.find(
    (b) => currentSemester >= b.fromSemester && currentSemester <= b.toSemester,
  );
  if (!band) return null; // semesters 1–2 are not advised
  return isOnProbation ? Math.ceil(band.hours * PROBATION_HOURS_FACTOR) : band.hours;
}

export const PRICE_PER_REPEATED_HOUR = 1000; // EGP (Req 83)
export const PRICE_PER_NEW_HOUR = 800; // EGP (Req 83)
export const BACHELOR_MIN_COMPLETED_HOURS_FOR_DEFERRAL = 157; // Req 64
export const MAX_SWAPS_PER_TERM = 2; // a student may complete at most 2 schedule swaps a term

// --- password reset (Req 2) ---
export const OTP_LENGTH = 6;
export const OTP_TTL_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;

// --- sessions ---
export const AUTH_COOKIE_NAME = 'token';
export const SESSION_TTL_HOURS = 24;

// Standard GUC day slots (verify with the team). Used by time pickers and the weekly grid.
export const DAY_SLOTS = Object.freeze([
  { index: 1, startTime: '08:15', endTime: '09:45' },
  { index: 2, startTime: '10:00', endTime: '11:30' },
  { index: 3, startTime: '11:45', endTime: '13:15' },
  { index: 4, startTime: '13:45', endTime: '15:15' },
  { index: 5, startTime: '15:45', endTime: '17:15' },
]);
