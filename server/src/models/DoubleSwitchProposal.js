import mongoose from 'mongoose';
import { noId, schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

export const DOUBLE_SWITCH_STATUS = Object.freeze({
  PENDING: 'PENDING',
  COMPLETED: 'COMPLETED',
  DECLINED: 'DECLINED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
});

const meetingSchema = new Schema(
  { day: String, startTime: String, endTime: String, room: String },
  noId,
);
const slotSchema = new Schema(
  { type: String, groupNumber: Number, meetings: [meetingSchema] },
  noId,
);
const courseSchema = new Schema({ code: String, name: String, slots: [slotSchema] }, noId);
const assignmentSchema = new Schema(
  {
    template: { type: Schema.Types.ObjectId, ref: 'ScheduleTemplate', required: true },
    groupNumber: { type: Number, required: true },
    tutorialNumber: { type: Number, required: true },
    major: String,
    semester: Number,
    items: [courseSchema],
  },
  noId,
);
const participantSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    request: { type: Schema.Types.ObjectId, ref: 'SwapRequest', required: true },
    scheduleVersion: { type: Number, required: true, min: 1 },
    fingerprint: { type: String, required: true },
    original: { type: assignmentSchema, required: true },
    acceptedAt: { type: Date, default: null },
  },
  noId,
);

const doubleSwitchProposalSchema = new Schema(
  {
    cycleKey: { type: String, required: true, immutable: true, unique: true },
    term: { type: Schema.Types.ObjectId, ref: 'AcademicTerm', required: true, immutable: true },
    // Cycle order matters: each participant receives the next participant's original assignment.
    participants: {
      type: [participantSchema],
      required: true,
      validate: [
        (participants) =>
          participants.length === 3 &&
          new Set(participants.map(({ student }) => String(student))).size === 3 &&
          new Set(participants.map(({ request }) => String(request))).size === 3 &&
          new Set(participants.map(({ original }) => String(original.template))).size === 3,
        'A Double Switch requires three distinct students, requests and assignments',
      ],
    },
    status: {
      type: String,
      enum: Object.values(DOUBLE_SWITCH_STATUS),
      default: DOUBLE_SWITCH_STATUS.PENDING,
      required: true,
    },
    expiresAt: { type: Date, required: true },
    completedAt: { type: Date, default: null },
    reason: { type: String, default: null },
  },
  schemaOptions(),
);

doubleSwitchProposalSchema.index({ 'participants.student': 1, createdAt: -1 });
doubleSwitchProposalSchema.index({ status: 1, expiresAt: 1 });

export const DoubleSwitchProposal = mongoose.model(
  'DoubleSwitchProposal',
  doubleSwitchProposalSchema,
);
