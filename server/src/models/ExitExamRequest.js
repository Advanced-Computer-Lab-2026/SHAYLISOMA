// REQ-103–115: shared exit-exam request storage; eligibility and decisions belong in services.
import mongoose from 'mongoose';
import { REQUEST_STATUSES } from '../constants/enums.js';
import { schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

const exitExamRequestSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    advisor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    terms: [{ type: Schema.Types.ObjectId, ref: 'AcademicTerm' }],
    reason: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: [REQUEST_STATUSES.PENDING, REQUEST_STATUSES.APPROVED, REQUEST_STATUSES.REJECTED],
      default: REQUEST_STATUSES.PENDING,
    },
    responseNote: { type: String, trim: true, default: null },
    decidedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    decidedAt: { type: Date, default: null },
    version: { type: Number, min: 1, validate: Number.isInteger, default: 1 },
  },
  schemaOptions(),
);

exitExamRequestSchema.index({ student: 1, createdAt: -1 });
exitExamRequestSchema.index({ advisor: 1, createdAt: -1 });
exitExamRequestSchema.index({ status: 1, createdAt: -1 });

export const ExitExamRequest = mongoose.model('ExitExamRequest', exitExamRequestSchema);
