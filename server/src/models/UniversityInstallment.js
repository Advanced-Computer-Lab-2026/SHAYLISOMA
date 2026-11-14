import mongoose from 'mongoose';
import { schemaOptions } from './schemaOptions.js';

// REQ-92: team-approved reference data supplied by authorized administration only.
// No endpoint or default generates university references, due dates or billing amounts.
const schema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reference: { type: String, required: true, trim: true, maxlength: 200 },
    dueAt: { type: Date, required: true },
    isEligibleForDeferral: { type: Boolean, default: false },
  },
  schemaOptions(),
);
schema.index({ student: 1, reference: 1 }, { unique: true });
schema.index({ student: 1, isEligibleForDeferral: 1, dueAt: 1 });
export const UniversityInstallment = mongoose.model('UniversityInstallment', schema);
