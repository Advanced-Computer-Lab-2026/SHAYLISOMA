import { z } from 'zod';
import { ROLES } from '../constants/enums.js';
import { paginationQuery } from './common.validators.js';

// REQ-10: account management accepts no academic, auth, or workflow fields.
export const accountActionSchema = z.strictObject({});

export const listUsersQuery = z.strictObject({
  ...paginationQuery,
  search: z.string().trim().optional(),
  role: z.enum(Object.values(ROLES)).optional(),
  accountStatus: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});
