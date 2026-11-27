import mongoose from 'mongoose';
import { ROLES } from '../constants/enums.js';
import { SCHEDULE_ACTIVITY_ACTIONS } from '../constants/scheduleActivity.js';
import { STAFF_EMAIL_DOMAIN } from '../constants/rules.js';
import { schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;
const STAFF_ROLES = [ROLES.ADVISOR, ROLES.COORDINATOR, ROLES.ADMIN];

const scheduleActivitySchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    studentId: { type: String, required: true, trim: true },
    action: {
      type: String,
      enum: Object.values(SCHEDULE_ACTIVITY_ACTIONS),
      required: true,
    },
    scheduleVersion: { type: Number, required: true, min: 1, validate: Number.isInteger },
    staff: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    staffFullName: { type: String, required: true, trim: true },
    staffEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      validate: (email) => email.endsWith(STAFF_EMAIL_DOMAIN),
    },
    staffRole: { type: String, enum: STAFF_ROLES, required: true },
    occurredAt: { type: Date, required: true, default: Date.now },
    reason: {
      type: String,
      trim: true,
      default: null,
      required: function requireReopenReason() {
        return this.action === SCHEDULE_ACTIVITY_ACTIONS.REOPENED;
      },
      maxlength: 1000,
    },
  },
  schemaOptions(),
);

scheduleActivitySchema.index({ student: 1, occurredAt: -1 });
scheduleActivitySchema.index({ occurredAt: -1 });
scheduleActivitySchema.index({ action: 1, occurredAt: -1 });

export const ScheduleActivity = mongoose.model('ScheduleActivity', scheduleActivitySchema);
