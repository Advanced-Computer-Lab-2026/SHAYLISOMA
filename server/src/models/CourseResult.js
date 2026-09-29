// Owner: Person 10 (Transcript) — academic history, Reqs 54–56, 61
// Current courses = IN_PROGRESS. Remaining courses are COMPUTED (curriculum − PASSED), never stored.
import mongoose from 'mongoose';
import { RESULT_PERIODS, RESULT_STATUSES, values } from '../constants/enums.js';
import { ACADEMIC_YEAR_REGEX } from '../constants/rules.js';
import { schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

const courseResultSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    academicYear: {
      type: String,
      required: true,
      match: [ACADEMIC_YEAR_REGEX, 'Academic year must look like 2025/2026'],
    },
    period: { type: String, enum: values(RESULT_PERIODS), required: true },
    grade: { type: String, trim: true, default: null }, // "A+", "B-", "F" … null while in progress
    status: { type: String, enum: values(RESULT_STATUSES), required: true },
    creditHours: { type: Number, min: 0, required: true },
  },
  schemaOptions(),
);

courseResultSchema.index({ student: 1, academicYear: 1, period: 1 });
courseResultSchema.index({ student: 1, course: 1 });

export const CourseResult = mongoose.model('CourseResult', courseResultSchema);
