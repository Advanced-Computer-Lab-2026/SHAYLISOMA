import { z } from 'zod';
import { AVAILABILITY, MAX_CAPACITY, SPECIALIZATIONS } from '../services/advisorWorkforcePolicy.js';
import { objectId } from './common.validators.js';

const leave = z.strictObject({
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  reason: z.string().trim().max(300).optional(),
});
const leaves = z
  .array(leave)
  .max(50)
  .superRefine((periods, context) => {
    const sorted = periods
      .map((item, index) => ({ ...item, index }))
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
    for (const [index, period] of sorted.entries()) {
      if (period.endDate < period.startDate)
        context.addIssue({
          code: 'custom',
          path: [period.index, 'endDate'],
          message: 'End date must be on or after start date',
        });
      if (index && sorted[index - 1].endDate >= period.startDate)
        context.addIssue({
          code: 'custom',
          path: [period.index, 'startDate'],
          message: 'Leave periods must not overlap',
        });
    }
  });
const personal = {
  revision: z.number().int().min(0),
  availability: z.enum(AVAILABILITY).optional(),
  leaves: leaves.optional(),
};
const hasChanges = (value) => Object.keys(value).length > 1;
export const personalWorkforceUpdate = z
  .strictObject(personal)
  .refine(hasChanges, 'Submit a setting to update');
export const workforceUpdate = z
  .strictObject({
    ...personal,
    capacity: z.number().int().min(1).max(MAX_CAPACITY).nullable().optional(),
    specializations: z
      .array(z.enum(SPECIALIZATIONS))
      .max(SPECIALIZATIONS.length)
      .refine((values) => new Set(values).size === values.length, 'Choose each specialization once')
      .optional(),
  })
  .refine(hasChanges, 'Submit a setting to update');
export const workforceParams = z.strictObject({ id: objectId });
