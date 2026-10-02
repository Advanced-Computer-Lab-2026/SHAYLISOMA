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
  });

export const listAcademicTermsQuery = z.object({ ...paginationQuery });

// REQ-17: merged dates are checked against the stored term in the service.
export const updateAcademicTermSchema = z
  .strictObject(createAcademicTermSchema.shape)
  .partial()
  .refine((input) => Object.keys(input).length > 0, 'Provide at least one field to update');
