import { z } from 'zod';
import { MAJORS, STUDENT_TYPES, values } from '../constants/enums.js';
import { objectId, paginationQuery } from './common.validators.js';

// REQ-30: statuses, capacity counters and schedule items cannot come from the client.
export const assignTemplateSchema = z.strictObject({ studentId: objectId, templateId: objectId });
export const scheduleStudentsQuery = z.strictObject({
  ...paginationQuery,
  search: z.string().trim().max(100).optional(),
  studentType: z.enum(values(STUDENT_TYPES)).optional(),
  major: z.enum(values(MAJORS)).optional(),
});
