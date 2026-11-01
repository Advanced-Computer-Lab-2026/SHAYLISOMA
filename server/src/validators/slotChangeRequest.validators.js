import { z } from 'zod';
import { objectId, paginationQuery } from './common.validators.js';

// REQ-40: ownership, status, responses and replacement slots are never client input.
export const createSlotChangeRequestBody = z.strictObject({
  originalSlot: objectId,
  preferenceNote: z
    .string()
    .trim()
    .max(2000, 'Use 2,000 characters or fewer')
    .optional()
    .default(''),
});

// REQ-41: the service always scopes history to the authenticated student.
export const listSlotChangeRequestsQuery = z.strictObject({
  ...paginationQuery,
  sort: z.enum(['createdAt', '-createdAt', 'updatedAt', '-updatedAt']).optional(),
});

export const slotChangeRequestParams = z.strictObject({ id: objectId });
export const slotChangeOptionsQuery = z.strictObject({});
