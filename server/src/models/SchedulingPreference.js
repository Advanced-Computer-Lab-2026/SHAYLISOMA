// Owner: Person 10 (Preferences) — Reqs 57–58
import mongoose from 'mongoose';
import { PREFERENCE_KINDS, values } from '../constants/enums.js';
import { noId, schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

const preferenceItemSchema = new Schema(
  {
    kind: { type: String, enum: values(PREFERENCE_KINDS), required: true },
    value: { type: String, required: true, trim: true }, // 'SUN', '08:15-11:30', '12' …
    priority: { type: Number, required: true, min: 1 }, // 1 = most important
  },
  noId,
);

const schedulingPreferenceSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    term: { type: Schema.Types.ObjectId, ref: 'AcademicTerm', required: true },
    items: [preferenceItemSchema],
    note: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  schemaOptions(),
);

schedulingPreferenceSchema.index({ student: 1, term: 1 }, { unique: true });

export const SchedulingPreference = mongoose.model(
  'SchedulingPreference',
  schedulingPreferenceSchema,
);
