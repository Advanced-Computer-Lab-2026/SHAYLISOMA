import { z } from 'zod';
import { MAJORS, SLOT_TYPES, values } from '../constants/enums.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Choose a valid identifier');
const major = z.enum(values(MAJORS)).optional();
const semester = z
  .string()
  .regex(/^(?:[1-9]|10)$/)
  .transform(Number)
  .optional();
export const dashboardQuery = z.strictObject({
  term: objectId.optional(),
  course: objectId.optional(),
  major,
  semester,
  component: z.enum(values(SLOT_TYPES)).optional(),
});
export const componentQuery = z.strictObject({ major, semester });
export const componentParams = z.strictObject({
  offering: objectId,
  component: z.enum(values(SLOT_TYPES)),
});
