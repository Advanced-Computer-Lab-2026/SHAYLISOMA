import { z } from 'zod';
import { STAFF_EMAIL_DOMAIN } from '../constants/rules.js';
import { paginationQuery } from './common.validators.js';

// REQ-11: an existing Advisor must have a staff GUC email.
export const lookupAdvisorQuery = z.strictObject({
  email: z
    .string({ error: 'Enter the advisor’s GUC email' })
    .trim()
    .toLowerCase()
    .pipe(z.email('Enter a valid email address'))
    .refine(
      (email) => email.endsWith(STAFF_EMAIL_DOMAIN),
      'Use an advisor email ending in @guc.edu.eg',
    ),
});

export const listAdvisorsQuery = z.strictObject({
  ...paginationQuery,
  search: z.string().trim().max(100).optional(),
});
export const addAdvisorSchema = z.strictObject({});
// REQ-12: removal accepts no account, assignment, or history changes from the client.
export const removeAdvisorSchema = z.strictObject({});
