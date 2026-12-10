import mongoose from 'mongoose';
import { schemaOptions } from '../../../models/schemaOptions.js';

const { Schema } = mongoose;
const feedbackSchema = new Schema(
  {
    session: { type: Schema.Types.ObjectId, ref: 'PeerBridgeSession', required: true },
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    tutor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    submittedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    fromRole: { type: String, enum: ['STUDENT', 'TUTOR'], required: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  schemaOptions(),
);

feedbackSchema.index({ session: 1, submittedBy: 1 }, { unique: true });
feedbackSchema.index({ tutor: 1, fromRole: 1, rating: 1 });
feedbackSchema.index({ student: 1, fromRole: 1, createdAt: -1 });

export const PeerBridgeFeedback = mongoose.model('PeerBridgeFeedback', feedbackSchema);
