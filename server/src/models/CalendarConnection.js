// REQ-116: proposed shared infrastructure, reviewed separately from the feature UI.
import mongoose from 'mongoose';
import { schemaOptions } from './schemaOptions.js';

const secretFields = ['encryptedTokens', 'stateHash', 'browserHash'];
const calendarConnectionSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    encryptedTokens: { type: String, select: false },
    calendarId: String,
    stateHash: { type: String, select: false },
    browserHash: { type: String, select: false },
    stateExpiresAt: Date,
    sessionVersion: Number,
    connectedAt: Date,
    lastSyncedAt: Date,
    syncedSchedule: { type: mongoose.Schema.Types.ObjectId, ref: 'StudentSchedule' },
    syncedVersion: Number,
    leaseId: String,
    leaseUntil: Date,
  },
  schemaOptions({ hide: secretFields }),
);

export const CalendarConnection = mongoose.model('CalendarConnection', calendarConnectionSchema);
