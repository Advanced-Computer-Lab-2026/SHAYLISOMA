import mongoose from 'mongoose';
import { schemaOptions } from '../../../models/schemaOptions.js';

const { Schema } = mongoose;
const tutorLockSchema = new Schema(
  {
    tutor: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    version: { type: Number, default: 0 },
    lockOwner: { type: String, default: null },
    lockedUntil: { type: Date, default: () => new Date(0) },
  },
  schemaOptions(),
);

export const PeerBridgeTutorLock = mongoose.model('PeerBridgeTutorLock', tutorLockSchema);
