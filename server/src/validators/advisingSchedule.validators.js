import { z } from 'zod';
import { idParamsSchema, objectId } from './common.validators.js';
import { BACHELOR_PROJECT_SEASONS } from '../models/StudentSchedule.js';

// REQ-58
export const advisingScheduleStudentParams = idParamsSchema;

// REQ-58
export const advisingScheduleBody = z.strictObject({
  slotIds: z.array(z.string().min(1)).max(100),
  // REQ-63: mandatory courses included before their groups are picked (checked server side)
  courseIds: z.array(objectId).max(30).optional(),
  // REQ-60: { season } adds or changes the bachelor project, null removes it, absent keeps it
  bachelorProject: z
    .strictObject({
      season: z.enum(BACHELOR_PROJECT_SEASONS, { error: 'Choose Winter or Spring' }),
    })
    .nullable()
    .optional(),
  // REQ-74: the draft version the editor opened, so an outdated save is refused
  version: z.number().int().positive(),
});

// REQ-62: nothing to send; the draft starts empty for the current term
export const createAdvisingDraftBody = z.strictObject({});
