import { z } from 'zod';
import { ADVISING_REASONS, ADVISING_WORKFLOW_STATUSES, MAJORS } from '../constants/enums.js';
import { PENDING_REQUEST_TYPES } from '../constants/advisorStudents.js';
import { objectId, paginationQuery } from './common.validators.js';

// REQ-50 (list), REQ-51 (search), REQ-52 (filters; all optional and combinable)
export const listAdvisingStudentsQuery = z.object({
  ...paginationQuery,
  search: z.string().trim().optional(),
  advisor: objectId.optional(),
  major: z.enum(Object.values(MAJORS)).optional(),
  advisingReason: z.enum(Object.values(ADVISING_REASONS)).optional(),
  scheduleStatus: z.enum(Object.values(ADVISING_WORKFLOW_STATUSES)).optional(),
  pendingRequestType: z.enum(Object.keys(PENDING_REQUEST_TYPES)).optional(),
});