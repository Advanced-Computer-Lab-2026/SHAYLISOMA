import { z } from 'zod';
import { idParamsSchema } from './common.validators.js';

// REQ-58
export const advisingScheduleStudentParams = idParamsSchema;

// REQ-58
export const advisingScheduleBody = z.strictObject({
  slotIds: z.array(z.string().min(1)).max(100),
  // REQ-74: the draft version the editor opened, so an outdated save is refused
  version: z.number().int().positive(),
});

// REQ-62: nothing to send; the draft starts empty for the current term
export const createAdvisingDraftBody = z.strictObject({});
