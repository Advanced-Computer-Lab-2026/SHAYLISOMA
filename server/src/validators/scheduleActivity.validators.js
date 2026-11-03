import { z } from 'zod';
import { SCHEDULE_ACTIVITY_ACTIONS } from '../constants/scheduleActivity.js';
import { paginationQuery } from './common.validators.js';

const blankAsUnset = (schema) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema);
const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date in YYYY-MM-DD format')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  }, 'Enter a valid date');

export const scheduleActivityQuery = z
  .object({
    ...paginationQuery,
    studentId: blankAsUnset(z.string().trim().min(1).max(50).optional()),
    search: blankAsUnset(z.string().trim().max(100).optional()),
    action: blankAsUnset(z.enum(Object.values(SCHEDULE_ACTIVITY_ACTIONS)).optional()),
    fromDate: blankAsUnset(dateOnly.optional()),
    toDate: blankAsUnset(dateOnly.optional()),
  })
  .superRefine((query, context) => {
    if (query.fromDate && query.toDate && query.fromDate > query.toDate) {
      context.addIssue({
        code: 'custom',
        path: ['fromDate'],
        message: 'The start date must be on or before the end date',
      });
    }
});
