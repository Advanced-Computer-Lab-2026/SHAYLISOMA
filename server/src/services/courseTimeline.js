// Sprint 3 · Survivability score. A course offering's timeline: the quizzes, project deadlines,
// announcements, midterm and final of one course in one term. Pure functions only (no database),
// shared by the offering rules (publishing needs a timeline) and the score.
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone.js';
import utc from 'dayjs/plugin/utc.js';
import { ASSESSMENT_TYPES } from '../constants/enums.js';
import { TIMEZONE } from '../constants/rules.js';

dayjs.extend(utc);
dayjs.extend(timezone);

/** A term date as the calendar day it falls on in Cairo, "YYYY-MM-DD". */
export const cairoDay = (date) => dayjs(date).tz(TIMEZONE).format('YYYY-MM-DD');

const NAMES = {
  [ASSESSMENT_TYPES.QUIZ]: 'quiz',
  [ASSESSMENT_TYPES.MIDTERM]: 'midterm',
  [ASSESSMENT_TYPES.FINAL]: 'final',
  [ASSESSMENT_TYPES.PROJECT]: 'project deadline',
  [ASSESSMENT_TYPES.ANNOUNCEMENT]: 'announcement',
};
export const assessmentName = (type) => NAMES[type] ?? 'assessment';

// What every published offering must have: students sit one midterm and one final per course
export const REQUIRED_TO_PUBLISH = [ASSESSMENT_TYPES.MIDTERM, ASSESSMENT_TYPES.FINAL];

/**
 * Why this timeline can't go on a published offering, as a list of sentences (empty when it
 * can). `term` needs startDate and endDate; without a term only the required types are checked.
 */
export function timelineDateErrors(assessments, term) {
  if (!term?.startDate || !term?.endDate) return [];
  const first = cairoDay(term.startDate);
  const last = cairoDay(term.endDate);
  return assessments.flatMap((assessment, index) =>
    assessment.date >= first && assessment.date <= last
      ? []
      : [
          {
            field: `assessments.${index}.date`,
            message: `Choose a date for “${assessment.title}” between ${first} and ${last}`,
          },
        ],
  );
}

export function timelineProblems(assessments = [], term = null) {
  const problems = [];
  const missing = REQUIRED_TO_PUBLISH.filter(
    (type) => !assessments.some((assessment) => assessment.type === type),
  );
  if (missing.length)
    problems.push(
      `add the ${missing.map(assessmentName).join(' and the ')} to the course timeline`,
    );

  if (term?.startDate && term?.endDate) {
    const [first, last] = [cairoDay(term.startDate), cairoDay(term.endDate)];
    const outside = assessments.filter(
      (assessment) => assessment.date < first || assessment.date > last,
    );
    if (outside.length)
      problems.push(
        `move ${outside.map((assessment) => `"${assessment.title}"`).join(', ')} inside the term (${first} to ${last})`,
      );
  }
  return problems;
}

// REQ-24: copied dates move by whole Cairo calendar days, so DST and clock times cannot skew them.
export function shiftTimeline(assessments = [], sourceTerm, targetTerm) {
  const sourceStart = dayjs.tz(cairoDay(sourceTerm.startDate), TIMEZONE);
  const targetStart = dayjs.tz(cairoDay(targetTerm.startDate), TIMEZONE);
  const shiftDays = targetStart.diff(sourceStart, 'day');
  const first = cairoDay(targetTerm.startDate);
  const last = cairoDay(targetTerm.endDate);
  const dropped = [];
  const shifted = [];

  for (const assessment of assessments) {
    const date = dayjs.tz(assessment.date, TIMEZONE).add(shiftDays, 'day').format('YYYY-MM-DD');
    if (date < first || date > last) {
      dropped.push(assessment.title);
      continue;
    }
    const { _id: _ignoredId, ...withoutId } = assessment;
    shifted.push({ ...withoutId, date, isTentative: true });
  }
  return { assessments: shifted, dropped };
}
