// Owner: Person 2 (Profile, notifications, wallet) — Reqs 5, 117, 119–121
import mongoose from 'mongoose';
import { schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, required: true, trim: true }, // e.g. 'ADVISOR_ASSIGNED'
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    link: { type: String, default: null }, // client route to open, e.g. '/schedule'
    isRead: { type: Boolean, default: false },
    readAt: { type: Date, default: null },
  },
  schemaOptions(),
);

notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
