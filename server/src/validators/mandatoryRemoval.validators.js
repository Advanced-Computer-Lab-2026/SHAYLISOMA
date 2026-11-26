import { z } from 'zod';
import { REQUEST_STATUSES } from '../constants/enums.js';
import { idParamsSchema, objectId, paginationQuery } from './common.validators.js';

const blankAsUnset = (schema) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema);
const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date in YYYY-MM-DD format')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  }, 'Enter a valid date');
const mandatoryRemovalStatuses = [
  REQUEST_STATUSES.PENDING,
  REQUEST_STATUSES.APPROVED,
  REQUEST_STATUSES.REJECTED,
];

export const listMandatoryRemovalRequestsQuery = z
  .strictObject({
    ...paginationQuery,
    search: z.string().trim().max(100).optional(),
    advisor: blankAsUnset(objectId.optional()),
    status: blankAsUnset(z.enum(mandatoryRemovalStatuses).optional()),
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

export const mandatoryRemovalRequestParams = idParamsSchema;

export const mandatoryRemovalDecisionBody = z.strictObject({
  decision: z.enum([REQUEST_STATUSES.APPROVED, REQUEST_STATUSES.REJECTED]),
  responseNote: z.string().trim().min(1, 'Provide a response note').max(2000),
});

// REQ-64: course eligibility is resolved from persisted transcript data in the service.
export const createMandatoryRemovalRequestSchema = z.strictObject({
  studentId: objectId,
  courseId: objectId,
  reason: z.string().trim().min(1, 'Provide a reason for the request').max(2000),
});
