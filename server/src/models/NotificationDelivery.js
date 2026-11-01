// REQ-117–121: durable outbox and delivery receipt; never returned through a public endpoint.
import mongoose from 'mongoose';
import { schemaOptions } from './schemaOptions.js';

const notificationDeliverySchema = new mongoose.Schema(
  {
    eventKey: { type: String, required: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    channel: { type: String, enum: ['IN_APP', 'EMAIL'], required: true },
    eventType: { type: String, required: true },
    payload: { type: mongoose.Schema.Types.Mixed, required: true },
    state: { type: String, enum: ['PENDING', 'DELIVERED', 'CANCELLED'], default: 'PENDING' },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, default: Date.now },
    leaseId: String,
    leaseUntil: Date,
    deliveredAt: Date,
    lastErrorCode: String,
  },
  schemaOptions(),
);

notificationDeliverySchema.index({ eventKey: 1, recipient: 1, channel: 1 }, { unique: true });
notificationDeliverySchema.index({ state: 1, nextAttemptAt: 1, leaseUntil: 1 });
export const NotificationDelivery = mongoose.model(
  'NotificationDelivery',
  notificationDeliverySchema,
);
