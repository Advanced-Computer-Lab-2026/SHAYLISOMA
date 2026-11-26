// REQ-103–115: shared graduation-plan storage; transitions and snapshot protection belong in services.
import mongoose from 'mongoose';
import { GRADUATION_PLAN_STATUSES, REQUEST_STATUSES, values } from '../constants/enums.js';
import { noId, schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

const planItemSchema = new Schema(
  {
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    term: { type: Schema.Types.ObjectId, ref: 'AcademicTerm', required: true },
  },
  noId,
);

const reviewSchema = new Schema(
  {
    submissionVersion: { type: Number, required: true, min: 1, validate: Number.isInteger },
    submittedAt: { type: Date, required: true },
    terms: [{ type: Schema.Types.ObjectId, ref: 'AcademicTerm' }],
    items: [planItemSchema],
    exitExamRequest: { type: Schema.Types.ObjectId, ref: 'ExitExamRequest', default: null },
    decision: {
      type: String,
      enum: [REQUEST_STATUSES.APPROVED, REQUEST_STATUSES.REJECTED, null],
      default: null,
    },
    responseNote: { type: String, trim: true, default: null },
    decidedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    decidedAt: { type: Date, default: null },
  },
  noId,
);

const graduationPlanSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    advisor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    terms: [{ type: Schema.Types.ObjectId, ref: 'AcademicTerm' }],
    items: [planItemSchema],
    exitExamRequest: { type: Schema.Types.ObjectId, ref: 'ExitExamRequest', default: null },
    status: {
      type: String,
      enum: values(GRADUATION_PLAN_STATUSES),
      default: GRADUATION_PLAN_STATUSES.DRAFT,
    },
    version: { type: Number, min: 1, validate: Number.isInteger, default: 1 },
    submittedAt: { type: Date, default: null },
    reviews: [reviewSchema],
  },
  schemaOptions(),
);

graduationPlanSchema.index({ advisor: 1, status: 1, updatedAt: -1 });
graduationPlanSchema.index({ status: 1, submittedAt: -1 });
graduationPlanSchema.index({ student: 1, status: 1 });

export const GraduationPlan = mongoose.model('GraduationPlan', graduationPlanSchema);
