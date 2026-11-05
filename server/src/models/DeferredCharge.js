import mongoose from 'mongoose';
import { schemaOptions } from './schemaOptions.js';

// REQ-92: agreed next-installment designation; no installment calendar exists yet.
const schema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ExtraHoursRequest',
      required: true,
      unique: true,
    },
    amount: { type: Number, required: true, min: 0.01 },
    status: { type: String, enum: ['OUTSTANDING'], default: 'OUTSTANDING' },
    installment: {
      type: String,
      enum: ['NEXT_UNIVERSITY_INSTALLMENT'],
      default: 'NEXT_UNIVERSITY_INSTALLMENT',
    },
  },
  schemaOptions(),
);
export const DeferredCharge = mongoose.model('DeferredCharge', schema);
