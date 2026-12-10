import { z } from 'zod';
import { DAYS } from '../../constants/enums.js';
import { objectId } from '../../validators/common.validators.js';

const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
  .refine((value) => ['00', '30'].includes(value.slice(3)), 'Use 30-minute time steps');
const minutesOf = (value) => {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
};

export const tutorProfileSchema = z
  .strictObject({
    preferredCourses: z.array(objectId).min(1).max(20),
    availability: z
      .array(
        z.union([
          z.strictObject({
            day: z.enum(Object.values(DAYS)),
            startTime: time,
            duration: z.union([z.literal(30), z.literal(60), z.literal(90)]),
          }),
          z.strictObject({
            day: z.enum(Object.values(DAYS)),
            startTime: time,
            endTime: time,
          }),
        ]),
      )
      .min(1)
      .max(42),
  })
  .strict()
  .superRefine((profile, context) => {
    if (new Set(profile.preferredCourses).size !== profile.preferredCourses.length) {
      context.addIssue({
        code: 'custom',
        path: ['preferredCourses'],
        message: 'Choose each course only once',
      });
    }
    const byDay = new Map();
    profile.availability.forEach((window, index) => {
      const start = minutesOf(window.startTime);
      const end = window.duration
        ? start + window.duration
        : minutesOf(window.endTime);
      if (end <= start || end > 24 * 60)
        context.addIssue({
          code: 'custom',
          path: ['availability', index],
          message: 'The session must end after its start and before midnight',
        });
      const windows = byDay.get(window.day) ?? [];
      if (windows.some((existing) => start < existing.end && end > existing.start)) {
        context.addIssue({
          code: 'custom',
          path: ['availability', index],
          message: 'Availability windows cannot overlap on the same day',
        });
      }
      windows.push({ start, end });
      byDay.set(window.day, windows);
    });
  });
