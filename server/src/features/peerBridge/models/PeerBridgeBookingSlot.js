import mongoose from 'mongoose';
import { schemaOptions } from '../../../models/schemaOptions.js';

const { Schema } = mongoose;
const bookingSlotSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    session: { type: Schema.Types.ObjectId, ref: 'PeerBridgeSession', required: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  schemaOptions(),
);
bookingSlotSchema.index({ session: 1 });

export const PeerBridgeBookingSlot = mongoose.model('PeerBridgeBookingSlot', bookingSlotSchema);
