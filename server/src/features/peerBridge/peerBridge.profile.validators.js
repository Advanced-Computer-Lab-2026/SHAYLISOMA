import { z } from 'zod';
import { DAYS } from '../../constants/enums.js';
import { objectId } from '../../validators/common.validators.js';

const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
  .refine((value) => ['00', '30'].includes(value.slice(3)), 'Use 30-minute time steps');

export const tutorProfileSchema = z
  .strictObject({
    preferredCourses: z.array(objectId).min(1).max(20),
    availability: z
      .array(z.strictObject({ day: z.enum(Object.values(DAYS)), startTime: time, endTime: time }))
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
      const start = Number(window.startTime.replace(':', ''));
      const end = Number(window.endTime.replace(':', ''));
      if (end <= start)
        context.addIssue({
          code: 'custom',
          path: ['availability', index, 'endTime'],
          message: 'End time must be after start time',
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
