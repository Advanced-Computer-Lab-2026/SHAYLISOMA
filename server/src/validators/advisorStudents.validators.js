import { z } from 'zod';
import { paginationQuery } from './common.validators.js';

// REQ-50. Search (REQ-51) and filters (REQ-52) are added here in commit 2.
export const listAdvisingStudentsQuery = z.object({
  ...paginationQuery,
});