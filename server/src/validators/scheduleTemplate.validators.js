import { z } from 'zod';
import { MAJORS, values } from '../constants/enums.js';
import { objectId, paginationQuery } from './common.validators.js';

const cohort = {
  term: objectId,
  major: z.enum(values(MAJORS)),
  semester: z.number().int().min(1).max(10),
  groupNumber: z.number().int().positive(),
  tutorialNumber: z.number().int().positive(),
};
const slots = z
  .array(objectId)
  .max(200)
  .refine(
    (ids) => new Set(ids.map((id) => id.toLowerCase())).size === ids.length,
    'Select each slot only once',
  );

// REQ-28, REQ-29: publication is a separate validated action.
// A new template is Tutorial 1 of its group unless the editor says otherwise
export const createTemplateSchema = z.strictObject({
  ...cohort,
  tutorialNumber: cohort.tutorialNumber.default(1),
  slots,
});
// `version` is the one the editor opened, so a save from an outdated tab is refused (REQ-29)
export const updateTemplateSchema = z
  .strictObject({ ...cohort, slots })
  .partial()
  .extend({ version: z.number().int().min(0).optional() })
  .refine(
    ({ version: _version, ...input }) => Object.keys(input).length > 0,
    'Provide at least one field to update',
  );
export const templateQuery = z.strictObject({
  ...paginationQuery,
  term: objectId.optional(),
  major: cohort.major.optional(),
  semester: z.coerce.number().int().min(1).max(10).optional(),
});
export const templateOptionsQuery = templateQuery.omit({ page: true, limit: true });
export const emptyActionSchema = z.strictObject({});
