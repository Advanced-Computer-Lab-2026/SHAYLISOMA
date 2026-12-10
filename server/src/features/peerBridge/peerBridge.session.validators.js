import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Choose a valid record');
const note = z.string().trim().max(1000).optional().default('');

export const createSessionSchema = z
  .object({
    tutorId: objectId,
    courseId: objectId,
    startsAt: z.coerce.date(),
    duration: z.coerce
      .number()
      .refine((value) => [30, 60, 90].includes(value), 'Duration must be 30, 60, or 90 minutes'),
    mode: z.enum(['ONLINE', 'IN_PERSON']),
    note,
    location: z.string().trim().max(300).optional().default(''),
    meetingLink: z.string().trim().url().max(2048).optional().or(z.literal('')).default(''),
  })
  .superRefine((value, context) => {
    if (value.mode === 'ONLINE' && !value.meetingLink)
      context.addIssue({
        code: 'custom',
        path: ['meetingLink'],
        message: 'Add a meeting link for online sessions',
      });
    if (value.mode === 'IN_PERSON' && !value.location)
      context.addIssue({
        code: 'custom',
        path: ['location'],
        message: 'Add a location for in-person sessions',
      });
  });

export const rescheduleSessionSchema = z.object({
  startsAtOptions: z.array(z.coerce.date()).min(1).max(5),
  duration: z.coerce
    .number()
    .refine((value) => [30, 60, 90].includes(value), 'Duration must be 30, 60, or 90 minutes'),
});

export const acceptRescheduleSchema = z.object({ startsAt: z.coerce.date() });

export const sessionIdParamsSchema = z.object({ sessionId: objectId });
export const studentIdParamsSchema = z.object({ studentId: objectId });
export const reasonSchema = z.object({ reason: z.string().trim().max(500).optional().default('') });

export const feedbackSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional().default(''),
});

export const advisorRecommendationSchema = z.object({
  courseId: objectId,
  suggestedTutorId: objectId.nullable().optional(),
  note: z.string().trim().max(500).optional().default(''),
});
