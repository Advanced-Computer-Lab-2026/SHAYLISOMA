// Owner: Person 2 (Wallet) — Req 89 (refunds/payments arrive in Sprint 2)
import mongoose from 'mongoose';
import { WALLET_TX_TYPES, values } from '../constants/enums.js';
import { schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

const walletTransactionSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: values(WALLET_TX_TYPES), required: true },
    amount: { type: Number, required: true, min: 0.01 }, // EGP, always positive
    reason: { type: String, required: true, trim: true },
    relatedModel: { type: String, default: null }, // e.g. 'ExtraHoursRequest'
    relatedId: { type: Schema.Types.ObjectId, default: null },
    balanceAfter: { type: Number, required: true, min: 0 },
  },
  schemaOptions(),
);

walletTransactionSchema.index({ student: 1, createdAt: -1 });

export const WalletTransaction = mongoose.model('WalletTransaction', walletTransactionSchema);
