// Owner: Person 6 (Course offerings) — Reqs 22–27
import mongoose from 'mongoose';
import { ASSESSMENT_TYPES, MAJORS, values } from '../constants/enums.js';
import { noId, schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

const courseOfferingSchema = new Schema(
  {
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    term: { type: Schema.Types.ObjectId, ref: 'AcademicTerm', required: true },
    instructors: [{ type: String, trim: true }],
    eligibleGroups: [
      new Schema(
        {
          major: { type: String, enum: values(MAJORS), required: true },
          semester: { type: Number, min: 1, max: 10, required: true },
        },
        noId,
      ),
    ],
    isPublished: { type: Boolean, default: false }, // only published offerings can be scheduled
    // Sprint 3 · Survivability score: the course's timeline this term. An offering cannot be
    // published without a midterm and a final (courseTimeline.js). `date` is the Cairo calendar
    // day; exams carry their sitting times, a deadline or announcement may have none.
    assessments: [
      new Schema({
        type: { type: String, enum: values(ASSESSMENT_TYPES), required: true },
        title: { type: String, trim: true, required: true, maxlength: 80 },
        date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
        startTime: { type: String, default: null },
        endTime: { type: String, default: null },
        weight: { type: Number, min: 0, max: 100, default: null }, // % of the course grade
        isTentative: { type: Boolean, default: false }, // date announced but not confirmed
      }),
    ],
  },
  schemaOptions(),
);

courseOfferingSchema.index({ course: 1, term: 1 }, { unique: true });
courseOfferingSchema.index({ term: 1, isPublished: 1 });

export const CourseOffering = mongoose.model('CourseOffering', courseOfferingSchema);
