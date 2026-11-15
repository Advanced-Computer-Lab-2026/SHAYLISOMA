import { z } from 'zod';
import { COURSE_TYPES, FACULTY, MAJORS, SEASONS } from '../constants/enums.js';
import { COURSE_CODE_REGEX } from '../constants/rules.js';
import { normalizeCourseCode } from '../models/Course.js';
import { paginationQuery } from './common.validators.js';

// REQ-19
export const listCoursesQuery = z.object({
  ...paginationQuery,
  search: z.string().trim().max(100).optional(),
});

const courseCode = z
  .string()
  .transform(normalizeCourseCode)
  .pipe(z.string().regex(COURSE_CODE_REGEX, 'Use a course code like CSEN 301'));
const hours = z.number().nonnegative('Hours cannot be negative');
// Credit hours are whole numbers (component hours may be fractions, e.g. a 1.5-hour lecture)
const creditHours = z
  .number()
  .int('Credit hours must be a whole number')
  .nonnegative('Hours cannot be negative');
const unique = (values) => [...new Set(values)];

// REQ-18: electives and HUMA use the same catalogue and validation as core courses.
export const createCourseSchema = z.strictObject({
  code: courseCode,
  name: z.string().trim().min(1, 'Enter a course name'),
  creditHours,
  lectureHours: hours.default(0),
  tutorialHours: hours.default(0),
  labHours: hours.default(0),
  type: z.enum(Object.values(COURSE_TYPES)),
  faculty: z.literal(FACULTY).default(FACULTY),
  majors: z
    .array(z.enum(Object.values(MAJORS)))
    .min(1, 'Select at least one major')
    .transform(unique),
  recommendedSemester: z.number().int().min(1).max(10),
  offeringSeasons: z
    .array(z.enum(Object.values(SEASONS)))
    .min(1, 'Select at least one season')
    .transform(unique),
  prerequisites: z.array(courseCode).default([]).transform(unique),
});

// REQ-20: omitted fields must stay unchanged, rather than receiving create defaults.
export const updateCourseSchema = createCourseSchema
  .partial()
  .extend({
    lectureHours: hours.optional(),
    tutorialHours: hours.optional(),
    labHours: hours.optional(),
    faculty: z.literal(FACULTY).optional(),
    prerequisites: z.array(courseCode).transform(unique).optional(),
  })
  .refine((input) => Object.keys(input).length > 0, 'Provide at least one field to update');
