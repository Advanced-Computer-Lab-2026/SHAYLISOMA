import mongoose from 'mongoose';
import { REQUEST_STATUSES, values } from '../constants/enums.js';
import { noId, schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;
// REQ-83, REQ-84: P6 request and cost snapshots; never add fields to User or StudentSchedule.
const courseSchema = new Schema(
  {
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    code: { type: String, required: true },
    name: { type: String, required: true },
    creditHours: { type: Number, required: true, min: 0 },
    requestedHours: { type: Number, required: true, min: 0 },
    isRepeated: { type: Boolean, required: true },
    pricePerHour: { type: Number, required: true, min: 0 },
    subtotal: { type: Number, required: true, min: 0 },
  },
  noId,
);
const eligibilitySchema = new Schema(
  {
    standardAllowance: { type: Number, required: true },
    scheduledHours: { type: Number, required: true },
    proposedHours: { type: Number, required: true },
    maximumTotalHours: { type: Number, required: true },
    isOnProbation: { type: Boolean, required: true },
    hasBachelorProject: { type: Boolean, required: true },
    checkedAt: { type: Date, required: true },
  },
  noId,
);
const schema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    advisor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    term: { type: Schema.Types.ObjectId, ref: 'AcademicTerm', required: true },
    schedule: { type: Schema.Types.ObjectId, ref: 'StudentSchedule', required: true },
    scheduleVersion: { type: Number, required: true },
    // REQ-83: approved Advisor declaration, not independently verified graduation status.
    isGraduatingWithinOneYear: { type: Boolean, required: true },
    courses: { type: [courseSchema], required: true },
    requestedHours: { type: Number, required: true, min: 0 },
    totalCost: { type: Number, required: true, min: 0 },
    eligibility: { type: eligibilitySchema, required: true },
    // REQ-84 displays these fields only. No decision or settlement actions in P6's current scope.
    decision: { type: String, enum: values(REQUEST_STATUSES), default: REQUEST_STATUSES.PENDING },
    settlementStatus: { type: String, default: 'NOT_APPLICABLE' },
    // REQ-86–88: additive decision metadata; settlement actions belong to P10.
    settlementOption: { type: String, enum: ['PAY_NOW', 'NEXT_INSTALLMENT', null], default: null },
    responseNote: { type: String, trim: true, default: '' },
    coordinator: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    decidedAt: { type: Date, default: null },
    // REQ-120: legacy charges have no reversal request until an Advisor submits one.
    reversalRequest: {
      type: new Schema({
        resource: { type: String, enum: ['payments', 'deferred-charges'], required: true },
        record: { type: Schema.Types.ObjectId, required: true },
        advisor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        reason: { type: String, required: true, maxlength: 500 },
        submittedAt: { type: Date, required: true },
        status: { type: String, enum: ['PENDING', 'COMPLETED', 'DECLINED'], required: true },
        resolvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
        resolvedAt: Date,
        resolutionReason: { type: String, maxlength: 500 },
      }),
      default: undefined,
      select: false,
    },
    // REQ-95/96: append only real future decisions and withdrawals; no legacy backfill.
    history: {
      type: [
        new Schema(
          {
            action: {
              type: String,
              enum: ['COORDINATOR_DECISION', 'WITHDRAWN', 'REFUNDED', 'CANCELLED'],
              required: true,
            },
            actor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
            occurredAt: { type: Date, required: true },
            decision: { type: String, enum: values(REQUEST_STATUSES), required: true },
            settlementStatus: { type: String, required: true },
            responseNote: { type: String, default: '' },
          },
          noId,
        ),
      ],
      default: [],
    },
  },
  schemaOptions(),
);
schema.path('courses').validate((courses) => courses.length > 0, 'Select at least one course');
schema.index({ createdAt: -1, _id: -1 });
schema.index({ student: 1, createdAt: -1 });
export const ExtraHoursRequest = mongoose.model('ExtraHoursRequest', schema);
