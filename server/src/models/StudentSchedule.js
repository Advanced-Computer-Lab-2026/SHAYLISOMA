// Owner: Person 7 (Schedule templates + student schedule) — one per student per term.
// Normal students: created from their group's template (Req 30). Advising drafts: Sprint 2.
import mongoose from 'mongoose';
import { SCHEDULE_SOURCES, SEASONS, values } from '../constants/enums.js';
import { noId, schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

const scheduleItemSchema = new Schema(
  {
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    slots: [{ type: Schema.Types.ObjectId, ref: 'Slot' }],
  },
  noId,
);

// REQ-60 (team-agreed new field): an eligible advising student's bachelor project and the season
// it will be taken in. Courses taken with it count as extra hours (REQ-83–92).
export const BACHELOR_PROJECT_SEASONS = Object.freeze([SEASONS.WINTER, SEASONS.SPRING]);
const bachelorProjectSchema = new Schema(
  {
    season: { type: String, enum: BACHELOR_PROJECT_SEASONS, required: true },
    addedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    addedAt: { type: Date, required: true },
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
    bachelorProject: { type: bachelorProjectSchema, default: null }, // REQ-60
  },
  schemaOptions(),
);

studentScheduleSchema.index({ student: 1, term: 1 }, { unique: true });
studentScheduleSchema.index({ template: 1 });

export const StudentSchedule = mongoose.model('StudentSchedule', studentScheduleSchema);
