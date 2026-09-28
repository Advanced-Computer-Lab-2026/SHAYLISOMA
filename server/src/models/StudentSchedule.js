// Owner: Person 7 (Schedule templates + student schedule) — one per student per term.
// Normal students: created from their group's template (Req 30). Advising drafts: Sprint 2.
import mongoose from 'mongoose';
import { SCHEDULE_SOURCES, values } from '../constants/enums.js';
import { noId, schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

const scheduleItemSchema = new Schema(
  {
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    slots: [{ type: Schema.Types.ObjectId, ref: 'Slot' }],
  },
  noId,
);

const studentScheduleSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    term: { type: Schema.Types.ObjectId, ref: 'AcademicTerm', required: true },
    source: { type: String, enum: values(SCHEDULE_SOURCES), required: true },
    template: { type: Schema.Types.ObjectId, ref: 'ScheduleTemplate', default: null },
    items: [scheduleItemSchema],
    version: { type: Number, default: 1 },
    processedAt: { type: Date, default: null },
  },
  schemaOptions(),
);

studentScheduleSchema.index({ student: 1, term: 1 }, { unique: true });
studentScheduleSchema.index({ template: 1 });

export const StudentSchedule = mongoose.model('StudentSchedule', studentScheduleSchema);
