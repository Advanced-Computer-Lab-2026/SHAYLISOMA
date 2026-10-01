import { z } from 'zod';
import {
  ACADEMIC_STANDING,
  MAJORS,
  STUDENT_TYPES,
  WORKFLOW_STATUSES,
} from '../constants/enums.js';
import { objectId, paginationQuery } from './common.validators.js';

export const listStudentsQuery = z.object({
  ...paginationQuery,
  search: z.string().trim().optional(),
  studentType: z.enum(Object.values(STUDENT_TYPES)).optional(),
  assignedAdvisor: objectId.optional(),
  major: z.enum(Object.values(MAJORS)).optional(),
  currentSemester: z.coerce.number().int().min(1).max(10).optional(),
  academicStanding: z.enum(Object.values(ACADEMIC_STANDING)).optional(),
  workflowStatus: z.enum(Object.values(WORKFLOW_STATUSES)).optional(),
  blockingStep: z.string().trim().min(1).optional(),
  accountStatus: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});
