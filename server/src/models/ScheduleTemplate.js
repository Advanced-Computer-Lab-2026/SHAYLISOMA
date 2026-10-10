// Owner: Person 7 (Schedule templates) — standard schedule for normal students, Reqs 28–30
import mongoose from 'mongoose';
import { MAJORS, values } from '../constants/enums.js';
import { schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

const scheduleTemplateSchema = new Schema(
  {
    term: { type: Schema.Types.ObjectId, ref: 'AcademicTerm', required: true },
    major: { type: String, enum: values(MAJORS), required: true },
    semester: { type: Number, min: 1, max: 10, required: true },
    groupNumber: { type: Number, required: true, min: 1 }, // the study group
    slots: [{ type: Schema.Types.ObjectId, ref: 'Slot' }],
    isPublished: { type: Boolean, default: false },
  },
  schemaOptions(),
);

// REQ-29: editors send back the version they opened, so an outdated save is refused
scheduleTemplateSchema.virtual('version').get(function version() {
  return this.__v;
});

scheduleTemplateSchema.index({ term: 1, major: 1, semester: 1, groupNumber: 1 }, { unique: true });

export const ScheduleTemplate = mongoose.model('ScheduleTemplate', scheduleTemplateSchema);
