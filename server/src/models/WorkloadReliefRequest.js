import mongoose from 'mongoose';
import { noId, schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;
const user = { type: Schema.Types.ObjectId, ref: 'User', required: true };
const statuses = [
  'AWAITING_PERMISSION',
  'AWAITING_COORDINATOR',
  'PARTIALLY_AUTHORIZED',
  'AUTHORIZED',
  'DELEGATED',
  'DECLINED',
  'CANCELLED',
  'EXPIRED',
  'RESOLVED',
];
const decision = new Schema(
  {
    draft: { type: Schema.Types.ObjectId, required: true },
    caseId: { type: String, required: true },
    version: { type: Number, required: true },
    recipient: user,
    consentRevision: { type: Number, required: true },
    expiresAt: { type: Date, required: true },
  },
  noId,
);
const event = new Schema(
  {
    status: { type: String, enum: statuses, required: true },
    actor: { type: Schema.Types.ObjectId, ref: 'User' },
    at: { type: Date, required: true },
    outcome: String,
    workloadPoints: Number,
    additionalRequestedPoints: Number,
    explanation: { type: String, maxlength: 300 },
    previousAuthorizations: { type: [decision], default: undefined },
    capacity: Number,
  },
  noId,
);

// EF-49: retained request history, with only one outstanding request per author/category.
const schema = new Schema(
  {
    advisor: user,
    requestedBy: user,
    category: { type: String, enum: ['GRADUATION_DRAFT', 'SCHEDULE_PREPARATION'], required: true },
    requestedPoints: { type: Number, required: true },
    explanation: { type: String, maxlength: 300 },
    status: { type: String, enum: statuses, required: true },
    expiresAt: { type: Date, required: true },
    outstanding: { type: Boolean, required: true },
    authorizations: [decision],
    history: [event],
  },
  schemaOptions(),
);
schema.index(
  { advisor: 1, category: 1 },
  { unique: true, partialFilterExpression: { outstanding: true } },
);
schema.index({ outstanding: 1, expiresAt: 1 });
export const WorkloadReliefRequest = mongoose.model('WorkloadReliefRequest', schema);
