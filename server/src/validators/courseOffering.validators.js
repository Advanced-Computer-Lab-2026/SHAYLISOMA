// Owner: Person 6 (Course offerings) — Reqs 22–27
import { z } from 'zod';
import { MAJORS, SLOT_TYPES, DAYS, values } from '../constants/enums.js';

const meetingSchema = z.object({
  day: z.enum(values(DAYS)),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Use HH:mm, e.g. 08:15'),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Use HH:mm, e.g. 09:45'),
  room: z.string().trim().optional(),
}).refine((data) => data.endTime > data.startTime, {
  message: "End time must be later than start time",
  path: ["endTime"],
});

const slotSchema = z.object({
  type: z.enum(values(SLOT_TYPES)),
  groupNumber: z.number().int().min(1),
  meetings: z.array(meetingSchema).min(1, 'A slot needs at least one meeting'),
  capacity: z.number().int().min(0),
});

// Separate create and update schemas to prevent .default() from leaking into PATCH requests.
export const createOfferingSchema = z.object({
  course: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid course ID'),
  term: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid term ID'),
  instructors: z.array(z.string().trim().min(1)).default([]),
  eligibleGroups: z.array(
    z.object({
      major: z.enum(values(MAJORS)),
      semester: z.number().int().min(1).max(10),
    })
  ).default([]),
  isPublished: z.boolean().optional(),
  slots: z.array(slotSchema).optional(),
});

export const updateOfferingSchema = z.object({
  course: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid course ID').optional(),
  term: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid term ID').optional(),
  instructors: z.array(z.string().trim().min(1)).optional(),
  eligibleGroups: z.array(
    z.object({
      major: z.enum(values(MAJORS)),
      semester: z.number().int().min(1).max(10),
    })
  ).optional(),
  isPublished: z.boolean().optional(),
  // REQ-25: retain persisted IDs so existing slots are not recreated during offering edits.
  slots: z.array(slotSchema.extend({
    _id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid slot ID').optional(),
  })).optional(),
}).refine((input) => Object.keys(input).length > 0, 'Provide at least one field to update');

export const updateSlotSchema = z.object({
  type: z.enum(values(SLOT_TYPES)).optional(),
  groupNumber: z.number().int().min(1).optional(),
  meetings: z.array(meetingSchema).optional(),
  capacity: z.number().int().min(0).optional(),
}).refine((input) => Object.keys(input).length > 0, 'Provide at least one field to update');
