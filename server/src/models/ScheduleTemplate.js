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
    // GUC structure: a major's semester has groups (Group 1, 2 ...), and every group has tutorials
    // (Tutorial 1, 2 ...). The students of one tutorial share one complete weekly schedule, so a
    // template is one TUTORIAL; its group's tutorials share their lectures. A normal student's
    // swap trades this whole tutorial schedule for another tutorial's (any group, same courses).
    groupNumber: { type: Number, required: true, min: 1 },
    tutorialNumber: { type: Number, required: true, min: 1, default: 1 },
    slots: [{ type: Schema.Types.ObjectId, ref: 'Slot' }],
    isPublished: { type: Boolean, default: false },
  },
  schemaOptions(),
);

// REQ-29: editors send back the version they opened, so an outdated save is refused
scheduleTemplateSchema.virtual('version').get(function version() {
  return this.__v;
});

scheduleTemplateSchema.index(
  { term: 1, major: 1, semester: 1, groupNumber: 1, tutorialNumber: 1 },
  { unique: true },
);

export const ScheduleTemplate = mongoose.model('ScheduleTemplate', scheduleTemplateSchema);

// Databases created before tutorials existed still have the old unique index on the group alone,
// which would refuse a second tutorial in the same group. Drop it once at startup (Mongoose then
// builds the new one). A fresh or reseeded database never has it.
const LEGACY_GROUP_INDEX = 'term_1_major_1_semester_1_groupNumber_1';
export async function dropLegacyGroupIndex() {
  const indexes = await ScheduleTemplate.collection.indexes().catch(() => []);
  if (indexes.some((index) => index.name === LEGACY_GROUP_INDEX)) {
    await ScheduleTemplate.collection.dropIndex(LEGACY_GROUP_INDEX);
    await ScheduleTemplate.createIndexes();
    console.info('✅ Schedule templates are now unique per group and tutorial');
  }
}
