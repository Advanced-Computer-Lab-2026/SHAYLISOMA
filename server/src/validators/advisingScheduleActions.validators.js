// Owner: Person 8 — REQ-71, 72, 75–82
import { z } from 'zod';
import { SLOT_TYPES } from '../constants/enums.js';
import { objectId } from './common.validators.js';

// The draft version the page loaded, so an action on an outdated draft is refused
const version = z.coerce.number().int().positive();

export const draftCourseParams = z.object({ id: objectId, courseId: objectId });
export const draftSlotParams = draftCourseParams.extend({
  type: z.enum(Object.values(SLOT_TYPES), { error: 'Choose lecture, tutorial or lab' }),
});

// REQ-71
export const addCourseBody = z.strictObject({ courseId: objectId, version });
// REQ-72, REQ-78: DELETE carries the version in the query string
export const versionQuery = z.object({ version });
// REQ-76, REQ-77
export const assignSlotBody = z.strictObject({ slotId: objectId, version });
// REQ-80, REQ-81
export const versionBody = z.strictObject({ version });
// REQ-82
export const reopenBody = z.strictObject({
  version,
  reason: z
    .string({ error: 'Give a reason for reopening the schedule' })
    .trim()
    .min(1, 'Give a reason for reopening the schedule')
    .max(1000, 'Keep the reason under 1000 characters'),
});

// Sprint 3 · Survivability score: ?add=<course id>,<course id> (at most 60 candidates)
export const survivabilityQuery = z.object({
  add: z
    .string()
    .regex(/^[0-9a-fA-F]{24}(,[0-9a-fA-F]{24}){0,59}$/, 'Send course ids separated by commas')
    .optional(),
});
