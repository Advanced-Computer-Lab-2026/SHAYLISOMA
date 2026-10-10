import { z } from 'zod';
import { MAJORS, values } from '../constants/enums.js';
import { objectId, paginationQuery } from './common.validators.js';

const cohort = {
  term: objectId,
  major: z.enum(values(MAJORS)),
  semester: z.number().int().min(1).max(10),
  groupNumber: z.number().int().positive(),
};
const slots = z
  .array(objectId)
  .max(200)
  .refine(
    (ids) => new Set(ids.map((id) => id.toLowerCase())).size === ids.length,
    'Select each slot only once',
  );

// REQ-28, REQ-29: publication is a separate validated action.
export const createTemplateSchema = z.strictObject({ ...cohort, slots });
// `version` is the one the editor opened, so a save from an outdated tab is refused (REQ-29)
export const updateTemplateSchema = createTemplateSchema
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
