import { z } from 'zod';
import { paginationQuery } from './common.validators.js';

// REQ-5: ?status=unread shows only unread notifications
export const listNotificationsQuery = z.object({
  status: z.enum(['all', 'unread']).default('all'),
  ...paginationQuery,
});
