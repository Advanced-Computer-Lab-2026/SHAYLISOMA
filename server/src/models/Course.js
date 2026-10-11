// Owner: Person 5 (Terms & course catalogue) — Reqs 18–21, 128
import mongoose from 'mongoose';
import { COURSE_TYPES, FACULTY, MAJORS, SEASONS, values } from '../constants/enums.js';
import { COURSE_CODE_REGEX } from '../constants/rules.js';
import { schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

/** "csen  301" -> "CSEN 301" */
export const normalizeCourseCode = (code) =>
  String(code ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .replace(/^([A-Z]+)(\d)/, '$1 $2');

const courseSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      set: normalizeCourseCode,
      match: [COURSE_CODE_REGEX, 'Course code must look like CSEN 301'],
    },
    name: { type: String, required: true, trim: true },
    creditHours: {
      type: Number,
      required: true,
      min: 0,
      validate: { validator: Number.isInteger, message: 'Credit hours must be a whole number' },
    },
    // 2 hours = 1 weekly meeting (curriculum sheet note)
    lectureHours: { type: Number, min: 0, default: 0 },
    tutorialHours: { type: Number, min: 0, default: 0 },
    labHours: { type: Number, min: 0, default: 0 },
    type: { type: String, enum: values(COURSE_TYPES), required: true },
    faculty: { type: String, enum: [FACULTY], default: FACULTY },
    majors: [{ type: String, enum: values(MAJORS) }],
    recommendedSemester: { type: Number, min: 1, max: 10 },
    offeringSeasons: [{ type: String, enum: values(SEASONS) }],
    prerequisites: [{ type: String, set: normalizeCourseCode }], // course CODES, not ids
  },
  schemaOptions(),
);

courseSchema.index({ majors: 1, recommendedSemester: 1 });

export const Course = mongoose.model('Course', courseSchema);
