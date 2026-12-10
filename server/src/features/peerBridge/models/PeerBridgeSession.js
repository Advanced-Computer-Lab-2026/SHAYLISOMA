import mongoose from 'mongoose';
import { schemaOptions } from '../../../models/schemaOptions.js';

const { Schema } = mongoose;
export const PEER_BRIDGE_SESSION_STATUSES = Object.freeze({
  PENDING: 'PENDING',
  ACCEPTED: 'ACCEPTED',
  DECLINED: 'DECLINED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
});
const sessionSchema = new Schema(
  {
    // M3 reads tutor/student/startsAt/endsAt/status from this collection.
    tutor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    duration: { type: Number, enum: [30, 60, 90], required: true },
    mode: { type: String, enum: ['ONLINE', 'IN_PERSON'], required: true },
    note: { type: String, trim: true, maxlength: 1000, default: '' },
    location: { type: String, trim: true, maxlength: 300, default: '' },
    meetingLink: { type: String, trim: true, maxlength: 2048, default: '' },
    status: {
      type: String,
      enum: Object.values(PEER_BRIDGE_SESSION_STATUSES),
      default: PEER_BRIDGE_SESSION_STATUSES.PENDING,
      required: true,
    },
    declineReason: { type: String, trim: true, maxlength: 500, default: '' },
    cancelReason: { type: String, trim: true, maxlength: 500, default: '' },
    rescheduleRequest: {
      status: { type: String, enum: ['PENDING', 'REJECTED'] },
      options: [
        {
          startsAt: { type: Date, required: true },
          endsAt: { type: Date, required: true },
        },
      ],
      proposedAt: Date,
      rejectedAt: Date,
      rejectedReason: { type: String, trim: true, maxlength: 500, default: '' },
    },
  },
  schemaOptions(),
);

sessionSchema.index({ tutor: 1, startsAt: 1, status: 1 });
sessionSchema.index({ student: 1, startsAt: 1, status: 1 });
sessionSchema.index({ course: 1, startsAt: 1 });

export const PeerBridgeSession = mongoose.model('PeerBridgeSession', sessionSchema);
