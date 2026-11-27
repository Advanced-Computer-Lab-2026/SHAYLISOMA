import mongoose from 'mongoose';
import { schemaOptions } from './schemaOptions.js';

// REQ-92: an outstanding charge, never a paid receipt. Isolate shared models for team review.
const schema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ExtraHoursRequest',
      required: true,
      unique: true,
    },
    term: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicTerm', required: true },
    installment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UniversityInstallment',
      required: true,
    },
    installmentReference: { type: String, required: true },
    installmentDueAt: { type: Date, required: true },
    reference: { type: String, required: true, unique: true },
    amount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, enum: ['EGP'], default: 'EGP' },
    settlementOption: { type: String, enum: ['NEXT_INSTALLMENT'], default: 'NEXT_INSTALLMENT' },
    confirmedAt: { type: Date, required: true },
    status: { type: String, enum: ['OUTSTANDING', 'CANCELLED'], default: 'OUTSTANDING' },
    schedule: { type: mongoose.Schema.Types.ObjectId, ref: 'StudentSchedule', required: true },
    scheduleVersion: { type: Number, required: true },
    activatedAt: { type: Date, required: true },
    activatedHours: { type: Number, required: true, min: 0 },
    addedCourses: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Course' }],
    // `type` as a field name must be declared as { type: String } (see Payment.events)
    events: [
      new mongoose.Schema(
        {
          type: { type: String },
          at: Date,
          actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          reason: String,
        },
        { _id: false },
      ),
    ],
  },
  schemaOptions(),
);
schema.index({ student: 1, createdAt: -1 });
schema.index({ installment: 1, status: 1 });
export const DeferredCharge = mongoose.model('DeferredCharge', schema);
