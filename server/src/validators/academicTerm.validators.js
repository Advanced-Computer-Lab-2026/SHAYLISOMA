import { z } from 'zod';
import { SEASONS } from '../constants/enums.js';
import { ACADEMIC_YEAR_REGEX } from '../constants/rules.js';
import { paginationQuery } from './common.validators.js';

const dateTime = z.iso.datetime({ offset: true }).transform((value) => new Date(value));

// When each season may start, as [first, last] month counted from January of the academic
// year's first year: Winter 2026/2027 starts Aug 2026–Feb 2027, Spring Jan–Apr 2027, Summer
// May–Aug 2027.
const START_MONTHS = { WINTER: [7, 13], SPRING: [12, 15], SUMMER: [16, 19] };
const MAX_TERM_MONTHS = 8;
const DEADLINE_LEAD_MONTHS = 3; // deadlines may come before the term, but not long before
const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const SEASON_NAMES = { WINTER: 'Winter', SPRING: 'Spring', SUMMER: 'Summer' };
const monthName = (year, month) => `${MONTH_NAMES[month % 12]} ${year + Math.floor(month / 12)}`;
const addMonths = (date, months) => {
  const next = new Date(date);
  next.setUTCMonth(next.getUTCMonth() + months);
  return next;
};

// REQ-16: all six dates are required; deadlines may precede the term start.
export const createAcademicTermSchema = z
  .strictObject({
    season: z.enum(Object.values(SEASONS)),
    academicYear: z
      .string()
      .trim()
      .regex(ACADEMIC_YEAR_REGEX, 'Use an academic year like 2026/2027'),
    startDate: dateTime,
    endDate: dateTime,
    teachingStartDate: dateTime,
    teachingEndDate: dateTime,
    advisingDeadline: dateTime,
    swapDeadline: dateTime,
  })
  .superRefine((term, context) => {
    for (const [start, end, message] of [
      ['startDate', 'endDate', 'Term end must be after term start'],
      ['teachingStartDate', 'teachingEndDate', 'Teaching end must be after teaching start'],
    ]) {
      if (term[end] <= term[start]) {
        context.addIssue({ code: 'custom', path: [end], message });
      }
    }
    // An academic year is two consecutive years ("2026/2027", not "2027/2026" or "2026/2030")
    const [first, second] = term.academicYear.split('/').map(Number);
    if (second !== first + 1) {
      context.addIssue({
        code: 'custom',
        path: ['academicYear'],
        message: 'Use two consecutive years, like 2026/2027',
      });
    }
    // Teaching happens inside the term
    if (term.teachingStartDate < term.startDate) {
      context.addIssue({
        code: 'custom',
        path: ['teachingStartDate'],
        message: "Teaching can't start before the term starts",
      });
    }
    if (term.teachingEndDate > term.endDate) {
      context.addIssue({
        code: 'custom',
        path: ['teachingEndDate'],
        message: "Teaching can't end after the term ends",
      });
    }
    // The dates belong to the named term: Winter 2026/2027 can't start in 2018
    const window = START_MONTHS[term.season];
    if (window && second === first + 1) {
      const earliest = new Date(Date.UTC(first, window[0], 1));
      const latest = new Date(Date.UTC(first, window[1] + 1, 1)); // up to the end of that month
      if (term.startDate < earliest || term.startDate >= latest) {
        context.addIssue({
          code: 'custom',
          path: ['startDate'],
          message: `${SEASON_NAMES[term.season]} ${term.academicYear} must start between ${monthName(first, window[0])} and ${monthName(first, window[1])}`,
        });
      }
    }
    if (term.endDate > addMonths(term.startDate, MAX_TERM_MONTHS)) {
      context.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: `A term can't be longer than ${MAX_TERM_MONTHS} months`,
      });
    }
    // Deadlines fall between a few months before the term starts and the end of the term
    const earliestDeadline = addMonths(term.startDate, -DEADLINE_LEAD_MONTHS);
    for (const [field, name] of [
      ['advisingDeadline', 'advising'],
      ['swapDeadline', 'swap'],
    ]) {
      if (term[field] < earliestDeadline || term[field] > term.endDate) {
        context.addIssue({
          code: 'custom',
          path: [field],
          message: `The ${name} deadline must fall between ${DEADLINE_LEAD_MONTHS} months before the term starts and the end of the term`,
        });
      }
    }
  });

export const listAcademicTermsQuery = z.object({
  ...paginationQuery,
  search: z.string().trim().max(100).optional(),
});

// REQ-17: merged dates are checked against the stored term in the service.
export const updateAcademicTermSchema = z
  .strictObject(createAcademicTermSchema.shape)
  .partial()
  .refine((input) => Object.keys(input).length > 0, 'Provide at least one field to update');
