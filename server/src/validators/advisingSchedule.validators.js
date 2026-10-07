import { z } from 'zod';
import { idParamsSchema } from './common.validators.js';

// REQ-58
export const advisingScheduleStudentParams = idParamsSchema;

// REQ-58
export const advisingScheduleBody = z.strictObject({
  slotIds: z.array(z.string().min(1)).max(100),
  version: z.number().int().positive().optional(),
});