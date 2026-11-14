// REQ-35–39: one normal student's whole-schedule swap request.
import mongoose from 'mongoose';
import { DAYS, MAJORS, SLOT_TYPES, SWAP_STATUSES, values } from '../constants/enums.js';
import { TIME_REGEX } from '../constants/rules.js';
import { noId, schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

const meetingSchema = new Schema(
  {
    day: { type: String, enum: values(DAYS), required: true },
    startTime: { type: String, match: TIME_REGEX, required: true },
    endTime: { type: String, match: TIME_REGEX, required: true },
    room: { type: String, default: '' },
  },
  noId,
);

const snapshotSlotSchema = new Schema(
  {
    slot: { type: Schema.Types.ObjectId, ref: 'Slot', required: true },
    type: { type: String, enum: values(SLOT_TYPES), required: true },
    groupNumber: { type: Number, required: true },
    meetings: { type: [meetingSchema], required: true },
  },
  noId,
);

const snapshotItemSchema = new Schema(
  {
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    code: { type: String, required: true },
    name: { type: String, default: '' },
    slots: { type: [snapshotSlotSchema], required: true },
  },
  noId,
);

const groupSnapshotSchema = new Schema(
  {
    template: { type: Schema.Types.ObjectId, ref: 'ScheduleTemplate', required: true },
    groupNumber: { type: Number, required: true },
    major: { type: String, enum: values(MAJORS), required: true },
    semester: { type: Number, required: true },
    items: { type: [snapshotItemSchema], required: true },
  },
  noId,
);

const swapRequestSchema = new Schema(
  {
    requester: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    term: { type: Schema.Types.ObjectId, ref: 'AcademicTerm', required: true, immutable: true },
    status: {
      type: String,
      enum: values(SWAP_STATUSES),
      default: SWAP_STATUSES.OPEN,
      required: true,
    },
    scheduleVersion: { type: Number, required: true, min: 1 },
    // The student who asked to take this request. Nothing moves until the requester confirms,
    // so a swap always needs both students to agree. Kept after completion: it is how the
    // second student's swap counts towards the per-term limit.
    acceptedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    acceptedAt: { type: Date, default: null },
    requesterSchedule: { type: groupSnapshotSchema, required: true, immutable: true },
    desiredGroups: {
      type: [groupSnapshotSchema],
      required: true,
      immutable: true,
      validate: [(groups) => groups.length > 0, 'At least one desired group is required'],
    },
  },
  schemaOptions(),
);

swapRequestSchema.index({ requester: 1, createdAt: -1 });
swapRequestSchema.index(
  { requester: 1 },
  { unique: true, partialFilterExpression: { status: SWAP_STATUSES.OPEN } },
);
swapRequestSchema.index({ term: 1, status: 1 });
swapRequestSchema.index({ acceptedBy: 1, term: 1, status: 1 });

export const SwapRequest = mongoose.model('SwapRequest', swapRequestSchema);
