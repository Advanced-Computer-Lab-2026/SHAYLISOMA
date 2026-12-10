import mongoose from 'mongoose';
import { schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;
// A draft author authorizes one recipient against exactly the reviewed draft version.
const schema = new Schema(
  {
    _id: { type: Schema.Types.ObjectId, ref: 'GraduationPlan' },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    draftVersion: { type: Number, required: true },
    revision: { type: Number, default: 1 },
    expiresAt: { type: Date, required: true },
    consumedAt: Date,
    withdrawnAt: Date,
  },
  schemaOptions(),
);

export const GraduationDelegationConsent = mongoose.model('GraduationDelegationConsent', schema);
