import { z } from 'zod';
import { MAJORS, SLOT_TYPES, values } from '../constants/enums.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Choose a valid identifier');
const major = z.enum(values(MAJORS)).optional();
const semester = z
  .string()
  .regex(/^(?:[1-9]|10)$/)
  .transform(Number)
  .optional();
export const dashboardQuery = z.strictObject({
  term: objectId.optional(),
  course: objectId.optional(),
  major,
  semester,
  component: z.enum(values(SLOT_TYPES)).optional(),
});
export const componentQuery = z.strictObject({
  major,
  semester,
  demand: z.literal('forecast').optional(),
});
export const componentParams = z.strictObject({
  offering: objectId,
  component: z.enum(values(SLOT_TYPES)),
});

export const termAnalyticsQuery = dashboardQuery.required({ term: true });
const reportOptions = {
  search: z.string().trim().max(100).optional(),
  sort: z
    .enum([
      'course',
      'component',
      'capacity',
      'assigned',
      'available',
      'unmet',
      'occupancy',
      'pressure',
      'shortage',
    ])
    .optional(),
  direction: z.enum(['asc', 'desc']).optional(),
};
export const exportQuery = termAnalyticsQuery.extend(reportOptions);
export const reportQuery = exportQuery.extend({
  page: z
    .string()
    .regex(/^[1-9]\d{0,5}$/)
    .transform(Number)
    .optional(),
  limit: z
    .string()
    .regex(/^(?:[1-9]|[1-9]\d|100)$/)
    .transform(Number)
    .optional(),
});
const capacity = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const previewBody = z.discriminatedUnion('operation', [
  z.strictObject({ operation: z.literal('add'), capacity: capacity.min(1) }),
  z.strictObject({ operation: z.literal('increase'), group: objectId, capacity }),
  z.strictObject({ operation: z.literal('reduce'), group: objectId, capacity }),
  z.strictObject({ operation: z.literal('consolidate'), group: objectId, target: objectId }),
]);
