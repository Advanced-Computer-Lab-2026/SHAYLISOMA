// Owner: Person 6 (Course offerings) — Reqs 22–27
import { z } from 'zod';
import { objectId, paginationQuery } from './common.validators.js';
import { MAJORS, SLOT_TYPES, DAYS, values } from '../constants/enums.js';

// Every message names the field in plain words: the offering form shows it under that input
const time = (example) =>
  z
    .string({ error: `Enter a time like ${example}` })
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, `Use HH:mm, e.g. ${example}`);

const wholeNumber = (what, min) =>
  z
    .number({ error: `Enter the ${what} as a number` })
    .int(`The ${what} must be a whole number`)
    .min(min, min === 0 ? `The ${what} cannot be negative` : `The ${what} must be ${min} or more`);

const meetingSchema = z.object({
  day: z.enum(values(DAYS), { error: 'Select a day' }),
  startTime: time('08:15'),
  endTime: time('09:45'),
  room: z.string().trim().optional(),
}).refine((data) => data.endTime > data.startTime, {
  message: "End time must be later than start time",
  path: ["endTime"],
});

// Two meetings of one group may not overlap (a student can't attend both)
function noOverlappingMeetings(meetings, ctx) {
  meetings.forEach((a, i) => {
    meetings.slice(0, i).forEach((b) => {
      if (a.day === b.day && a.startTime < b.endTime && b.startTime < a.endTime) {
        ctx.addIssue({
          code: 'custom',
          path: [i, 'startTime'],
          message: 'This meeting overlaps another meeting of the same group',
        });
      }
    });
  });
}

const slotSchema = z.object({
  type: z.enum(values(SLOT_TYPES), { error: 'Select a slot type' }),
  groupNumber: wholeNumber('group number', 1),
  meetings: z.array(meetingSchema).min(1, 'A slot needs at least one meeting').superRefine(noOverlappingMeetings),
  capacity: wholeNumber('capacity', 0),
});

const eligibleGroupSchema = z.object({
  major: z.enum(values(MAJORS), { error: 'Select a major' }),
  semester: z
    .number({ error: 'Select a semester' })
    .int('Semester must be 1–10')
    .min(1, 'Semester must be 1–10')
    .max(10, 'Semester must be 1–10'),
});

const reference = (what) =>
  z.string({ error: `Select a ${what}` }).regex(/^[0-9a-fA-F]{24}$/, `Select a ${what}`);

// Separate create and update schemas to prevent .default() from leaking into PATCH requests.
export const createOfferingSchema = z.object({
  course: reference('course'),
  term: reference('term'),
  instructors: z.array(z.string().trim().min(1)).default([]),
  eligibleGroups: z.array(eligibleGroupSchema).default([]),
  isPublished: z.boolean().optional(),
  slots: z.array(slotSchema).optional(),
});

export const updateOfferingSchema = z.object({
  course: reference('course').optional(),
  term: reference('term').optional(),
  instructors: z.array(z.string().trim().min(1)).optional(),
  eligibleGroups: z.array(eligibleGroupSchema).optional(),
  isPublished: z.boolean().optional(),
  // REQ-25: retain persisted IDs so existing slots are not recreated during offering edits.
  slots: z.array(slotSchema.extend({
    _id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid slot ID').optional(),
  })).optional(),
}).refine((input) => Object.keys(input).length > 0, 'Provide at least one field to update');

export const updateSlotSchema = z.object({
  type: z.enum(values(SLOT_TYPES), { error: 'Select a slot type' }).optional(),
  groupNumber: wholeNumber('group number', 1).optional(),
  meetings: z.array(meetingSchema).min(1, 'A slot needs at least one meeting').superRefine(noOverlappingMeetings).optional(),
  capacity: wholeNumber('capacity', 0).optional(),
}).refine((input) => Object.keys(input).length > 0, 'Provide at least one field to update');

// REQ-23: list filters. Repeated or unknown values are rejected with 400 instead of crashing.
// The page sends empty filters as "" (e.g. ?term=), which means "no filter".
const blankAsUnset = (schema) => z.preprocess((value) => (value === '' ? undefined : value), schema);
export const listOfferingsQuery = z.object({
  ...paginationQuery,
  term: blankAsUnset(objectId.optional()),
  isPublished: blankAsUnset(z.enum(['true', 'false']).optional()),
  search: z.string().trim().max(100).optional(),
  sort: blankAsUnset(z.enum(['isPublished', '-isPublished']).optional()),
});
