import { z } from 'zod';
import { paginationQuery } from './common.validators.js';

export const listStudentsQuery = z.object({
  ...paginationQuery,
  search: z.string().trim().optional(),
});
