import { z } from 'zod';
import { objectId, paginationQuery } from './common.validators.js';
import { REQUEST_STATUSES } from '../constants/enums.js';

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

// REQ-42: the server chooses the new status; withdrawal accepts no editable fields.
export const withdrawSlotChangeRequestBody = z.strictObject({});

// REQ-44, REQ-45: filters narrow the authenticated staff scope; they never replace it.
export const staffSlotChangeRequestsQuery = z.strictObject({
  ...paginationQuery,
  search: z.string().trim().max(100).optional(),
  status: z.enum(Object.values(REQUEST_STATUSES)).optional(),
  advisor: objectId.optional(),
  course: objectId.optional(),
  submittedOn: z.iso.date().optional(),
});
