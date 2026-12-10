import mongoose from 'mongoose';
import { schemaOptions } from '../../../models/schemaOptions.js';

const { Schema } = mongoose;
const advisorRecommendationSchema = new Schema(
  {
    advisor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    suggestedTutor: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    note: { type: String, trim: true, maxlength: 500, default: '' },
  },
  schemaOptions(),
);

advisorRecommendationSchema.index({ student: 1, course: 1 }, { unique: true });
advisorRecommendationSchema.index({ advisor: 1, student: 1 });

export const PeerBridgeAdvisorRecommendation = mongoose.model(
  'PeerBridgeAdvisorRecommendation',
  advisorRecommendationSchema,
);
