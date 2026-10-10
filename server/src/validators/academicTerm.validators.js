import { z } from 'zod';
import { SEASONS } from '../constants/enums.js';
import { ACADEMIC_YEAR_REGEX } from '../constants/rules.js';
import { paginationQuery } from './common.validators.js';

const dateTime = z.iso.datetime({ offset: true }).transform((value) => new Date(value));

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
  });

export const listAcademicTermsQuery = z.object({ ...paginationQuery });

// REQ-17: merged dates are checked against the stored term in the service.
export const updateAcademicTermSchema = z
  .strictObject(createAcademicTermSchema.shape)
  .partial()
  .refine((input) => Object.keys(input).length > 0, 'Provide at least one field to update');
