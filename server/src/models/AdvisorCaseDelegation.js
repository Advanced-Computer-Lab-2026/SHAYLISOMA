import mongoose from 'mongoose';
import { noId, schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;
const ref = (model) => ({ type: Schema.Types.ObjectId, ref: model, required: true });
const statuses = ['ACTIVE', 'COMPLETED', 'REVOKED', 'EXPIRED'];
const change = new Schema(
  {
    status: { type: String, enum: statuses, required: true },
    actor: { type: Schema.Types.ObjectId, ref: 'User' },
    at: { type: Date, required: true },
    outcome: String,
  },
  noId,
);

// EF-44?46: retain closed grants and enforce one open grant per academic request.
const schema = new Schema(
  {
    caseId: { type: String, required: true },
    source: { type: Schema.Types.ObjectId, required: true },
    kind: {
      type: String,
      enum: ['SLOT_CHANGE', 'GRADUATION_DRAFT', 'SCHEDULE_PREPARATION'],
      required: true,
    },
    student: ref('User'),
    originalAdvisor: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    recipient: ref('User'),
    approvedBy: ref('User'),
    reason: { type: String, required: true, maxlength: 300 },
    priority: { type: String, required: true },
    startsAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    status: { type: String, enum: statuses, required: true },
    actions: [
      {
        type: String,
        enum: [
          'VIEW',
          'COMPARE',
          'APPROVE',
          'REJECT',
          'EDIT_DRAFT',
          'SUBMIT_DRAFT',
          'VIEW_PREPARATION',
          'EDIT_PREPARATION',
          'SEND_FOR_STUDENT_REVIEW',
        ],
      },
    ],
    scheduleBinding: {
      term: { type: Schema.Types.ObjectId, ref: 'AcademicTerm' },
      scheduleAtApproval: { type: Schema.Types.ObjectId, ref: 'StudentSchedule' },
      versionAtApproval: Number,
    },
    history: [change],
    revision: { type: Number, default: 1 },
    reliefRequest: { type: Schema.Types.ObjectId, ref: 'WorkloadReliefRequest' },
    recommendedAdvisor: { type: Schema.Types.ObjectId, ref: 'User' },
    overrideReason: String,
    workloadImpact: {
      points: Number,
      sourceBefore: Number,
      sourceAfter: Number,
      recipientBefore: Number,
      recipientAfter: Number,
    },
    revocationReason: String,
    approvalKey: { type: String, required: true },
    approvalFingerprint: { type: String, required: true },
  },
  schemaOptions(),
);
schema.index({ source: 1 }, { unique: true, partialFilterExpression: { status: 'ACTIVE' } });
schema.index({ caseId: 1 }, { unique: true, partialFilterExpression: { status: 'ACTIVE' } });
schema.index({ recipient: 1, status: 1, expiresAt: 1 });
schema.index({ approvedBy: 1, approvalKey: 1 });
export const AdvisorCaseDelegation = mongoose.model('AdvisorCaseDelegation', schema);
