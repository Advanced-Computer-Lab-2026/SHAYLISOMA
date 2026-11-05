import mongoose from 'mongoose';
import { schemaOptions } from './schemaOptions.js';

// REQ-91: one settlement attempt per approved request; no card data is stored.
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
    currency: { type: String, enum: ['egp'], default: 'egp' },
    method: { type: String, enum: ['WALLET', 'STRIPE'], required: true },
    status: { type: String, enum: ['PENDING', 'SUCCEEDED'], default: 'PENDING' },
    gatewaySessionId: { type: String, default: null },
    paidAt: { type: Date, default: null },
  },
  schemaOptions(),
);
export const Payment = mongoose.model('Payment', schema);
