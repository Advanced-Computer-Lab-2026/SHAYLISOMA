import mongoose from 'mongoose';
import { PEER_BRIDGE_GRADES, PEER_BRIDGE_SETTINGS_KEY } from '../peerBridge.constants.js';
import { schemaOptions } from '../../../models/schemaOptions.js';

const { Schema } = mongoose;

const peerBridgeSettingsSchema = new Schema(
  {
    key: {
      type: String,
      enum: [PEER_BRIDGE_SETTINGS_KEY],
      default: PEER_BRIDGE_SETTINGS_KEY,
      required: true,
    },
    minimumTutorGrade: { type: String, enum: PEER_BRIDGE_GRADES, default: 'B', required: true },
    minimumCompletedPeriods: { type: Number, min: 1, max: 20, default: 2, required: true },
    maxConcurrentActiveSessions: { type: Number, min: 1, max: 100, default: 3, required: true },
    challengingCourseGrade: {
      type: String,
      enum: PEER_BRIDGE_GRADES,
      default: 'C',
      required: true,
    },
  },
  schemaOptions(),
);

peerBridgeSettingsSchema.index({ key: 1 }, { unique: true });

export const PeerBridgeSettings = mongoose.model('PeerBridgeSettings', peerBridgeSettingsSchema);
