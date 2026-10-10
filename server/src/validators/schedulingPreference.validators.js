import { z } from 'zod';
import { DAYS, PREFERENCE_KINDS, values } from '../constants/enums.js';
import { idParamsSchema } from './common.validators.js';

const timeRangeSchema = z
  .string()
  .regex(
    /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/,
    'Time range must use HH:mm-HH:mm format',
  )
  .refine(
    (value) => {
      const [startTime, endTime] = value.split('-');
      return startTime < endTime;
    },
    {
      message: 'End time must be later than start time',
    },
  );

const dayValueSchema = z.enum(values(DAYS), 'Choose a day');

// REQ-57: 1 is the most important preference
const PRIORITY_MESSAGE = 'Priority must be a whole number from 1 to 100';
const prioritySchema = z
  .number(PRIORITY_MESSAGE)
  .int(PRIORITY_MESSAGE)
  .min(1, PRIORITY_MESSAGE)
  .max(100, PRIORITY_MESSAGE);

// Split on `kind`, so an error names the faulty field (items.2.value) instead of "Invalid input"
const preferenceItemSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.enum([
      PREFERENCE_KINDS.PREFERRED_DAY,
      PREFERENCE_KINDS.AVOIDED_DAY,
      PREFERENCE_KINDS.DAY_OFF,
    ]),
    value: dayValueSchema,
    priority: prioritySchema,
  }),

  z.strictObject({
    kind: z.enum([
      PREFERENCE_KINDS.PREFERRED_TIME,
      PREFERENCE_KINDS.AVOIDED_TIME,
    ]),
    value: timeRangeSchema,
    priority: prioritySchema,
  }),

  z.strictObject({
    kind: z.literal(PREFERENCE_KINDS.PREFERRED_GROUP),
    value: z.string().regex(/^[1-9]\d*$/, 'Group number must be a whole number of 1 or more'),
    priority: prioritySchema,
  }),
]);

// REQ-57
export const schedulingPreferenceBody = z
  .strictObject({
    items: z.array(preferenceItemSchema).max(50),
    note: z.string().trim().max(1000).optional(),
  })
  .refine(
    ({ items }) => {
      const priorities = items.map((item) => item.priority);
      return new Set(priorities).size === priorities.length;
    },
    {
      message: 'Each preference must have a unique priority',
      path: ['items'],
    },
  );

// REQ-58
export const schedulingPreferenceStudentParams = idParamsSchema;