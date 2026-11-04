import { z } from 'zod';
import { objectId, paginationQuery } from './common.validators.js';
import { STUDENT_ID_REGEX } from '../constants/rules.js';

// REQ-83: only course IDs, hours and the declaration are client inputs. Prices are server-owned.
export const createExtraHoursBody = z
  .object({
    studentId: z.string().trim().regex(STUDENT_ID_REGEX, 'Use a GUC student ID such as 64-12345'),
    isGraduatingWithinOneYear: z.boolean(),
    courses: z
      .array(z.object({ course: objectId, requestedHours: z.number().positive().max(34) }).strict())
      .min(1, 'Select at least one course')
      .max(34),
  })
  .strict()
  .refine(
    (input) =>
      new Set(input.courses.map((line) => line.course.toLowerCase())).size === input.courses.length,
    { path: ['courses'], message: 'Select each course only once' },
  );
export const extraHoursOptionsQuery = z
  .object({
    studentId: z.string().trim().regex(STUDENT_ID_REGEX, 'Use a GUC student ID such as 64-12345'),
  })
  .strict();
// REQ-84, REQ-85: search only, without the REQ-86 filters.
export const extraHoursListQuery = z
  .object({ ...paginationQuery, search: z.string().trim().max(30).optional() })
  .strict();
