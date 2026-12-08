import mongoose from 'mongoose';
import { schemaOptions, noId } from '../../../models/schemaOptions.js';

const { Schema } = mongoose;
const referenceSchema = new Schema(
  { record: { type: Schema.Types.ObjectId, required: true }, createdByScript: { type: Boolean } },
  noId,
);

const demoManifestSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    label: { type: String, required: true },
    users: { type: [referenceSchema], default: [] },
    courseResults: [{ type: Schema.Types.ObjectId, ref: 'CourseResult' }],
    sessions: [{ type: Schema.Types.ObjectId, ref: 'PeerBridgeSession' }],
    feedback: [{ type: Schema.Types.ObjectId, ref: 'PeerBridgeFeedback' }],
    advisorRecommendations: [
      { type: Schema.Types.ObjectId, ref: 'PeerBridgeAdvisorRecommendation' },
    ],
    notifications: [{ type: Schema.Types.ObjectId, ref: 'Notification' }],
    tutorProfiles: [{ type: Schema.Types.ObjectId, ref: 'PeerBridgeTutorProfile' }],
    tutorProfileRestorations: [
      new Schema(
        {
          profile: { type: Schema.Types.ObjectId, ref: 'PeerBridgeTutorProfile', required: true },
          previous: { type: Schema.Types.Mixed, required: true },
        },
        noId,
      ),
    ],
    advisorAssignments: [
      new Schema(
        {
          student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
          previousAdvisor: { type: Schema.Types.ObjectId, ref: 'User', default: null },
        },
        noId,
      ),
    ],
  },
  schemaOptions(),
);

export const PeerBridgeDemoManifest = mongoose.model('PeerBridgeDemoManifest', demoManifestSchema);
