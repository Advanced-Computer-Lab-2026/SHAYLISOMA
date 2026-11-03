import { z } from 'zod';
import { objectId, paginationQuery } from './common.validators.js';

export const listMandatoryRemovalRequestsQuery = z.strictObject({
  ...paginationQuery,
  search: z.string().trim().max(100).optional(),
});

// REQ-64: course eligibility is resolved from persisted transcript data in the service.
export const createMandatoryRemovalRequestSchema = z.strictObject({
  studentId: objectId,
  courseId: objectId,
  reason: z.string().trim().min(1, 'Provide a reason for the request').max(2000),
});
