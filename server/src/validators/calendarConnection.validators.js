import { z } from 'zod';

export const emptyCalendarBody = z.object({}).strict();
export const calendarCallbackQuery = z
  .object({
    state: z.string().regex(/^[a-f\d]{64}$/),
    code: z.string().min(1).max(4096).optional(),
    error: z.string().min(1).max(200).optional(),
  })
  .refine((query) => Boolean(query.code) !== Boolean(query.error), {
    message: 'Invalid calendar callback',
  });
