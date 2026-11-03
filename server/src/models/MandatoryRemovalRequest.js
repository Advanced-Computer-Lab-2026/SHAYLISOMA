// REQ-64: an Advisor's request to remove one transcript-derived mandatory course.
import mongoose from 'mongoose';
import { REQUEST_STATUSES } from '../constants/enums.js';
import { schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

const mandatoryRemovalRequestSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true, immutable: true },
    advisor: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    reason: { type: String, required: true, trim: true, maxlength: 2000 },
    status: {
      type: String,
      enum: [REQUEST_STATUSES.PENDING, REQUEST_STATUSES.APPROVED, REQUEST_STATUSES.REJECTED],
      default: REQUEST_STATUSES.PENDING,
      required: true,
    },
    submittedAt: { type: Date, required: true, default: Date.now, immutable: true },
    responseNote: { type: String, trim: true, default: null },
    decidedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    decidedAt: { type: Date, default: null },
    version: { type: Number, min: 1, validate: Number.isInteger, default: 1 },
  },
  schemaOptions(),
);

// REQ-64: concurrent submissions cannot create duplicate pending requests.
mandatoryRemovalRequestSchema.index(
  { student: 1, course: 1 },
  { unique: true, partialFilterExpression: { status: REQUEST_STATUSES.PENDING } },
);
mandatoryRemovalRequestSchema.index({ advisor: 1, submittedAt: -1 });

export const MandatoryRemovalRequest = mongoose.model(
  'MandatoryRemovalRequest',
  mandatoryRemovalRequestSchema,
);
