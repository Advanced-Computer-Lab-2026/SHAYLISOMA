import mongoose from 'mongoose';
import { DAYS, values } from '../../../constants/enums.js';
import { schemaOptions, noId } from '../../../models/schemaOptions.js';

const { Schema } = mongoose;

const availabilityWindowSchema = new Schema(
  {
    day: { type: String, enum: values(DAYS), required: true },
    startTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    endTime: { type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    duration: { type: Number, enum: [30, 60, 90] },
  },
  noId,
);

const peerBridgeTutorProfileSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    preferredCourses: [{ type: Schema.Types.ObjectId, ref: 'Course', required: true }],
    availability: { type: [availabilityWindowSchema], default: [] },
    isVolunteering: { type: Boolean, default: true, required: true },
    volunteeredAt: { type: Date, default: Date.now, required: true },
  },
  schemaOptions(),
);

peerBridgeTutorProfileSchema.index({ student: 1 }, { unique: true });
peerBridgeTutorProfileSchema.index({ isVolunteering: 1, preferredCourses: 1 });

export const PeerBridgeTutorProfile = mongoose.model(
  'PeerBridgeTutorProfile',
  peerBridgeTutorProfileSchema,
);
