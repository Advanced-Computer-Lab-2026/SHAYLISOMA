// Owner: Person 5 (Terms & course catalogue) — Reqs 16–17
import mongoose from 'mongoose';
import { SEASONS, values } from '../constants/enums.js';
import { ACADEMIC_YEAR_REGEX } from '../constants/rules.js';
import { schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

const academicTermSchema = new Schema(
  {
    season: { type: String, enum: values(SEASONS), required: true },
    academicYear: {
      type: String,
      required: true,
      match: [ACADEMIC_YEAR_REGEX, 'Academic year must look like 2026/2027'],
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    teachingStartDate: { type: Date, required: true },
    teachingEndDate: { type: Date, required: true },
    advisingDeadline: { type: Date, required: true }, // affected actions are blocked after it
    swapDeadline: { type: Date, required: true }, // normal-student whole-schedule swap deadline
    isCurrent: { type: Boolean, default: false }, // exactly one current term
  },
  schemaOptions(),
);

academicTermSchema.index({ season: 1, academicYear: 1 }, { unique: true });

academicTermSchema.virtual('name').get(function () {
  const season = this.season ? this.season[0] + this.season.slice(1).toLowerCase() : '';
  return `${season} ${this.academicYear ?? ''}`.trim(); // "Winter 2026/2027"
});

export const AcademicTerm = mongoose.model('AcademicTerm', academicTermSchema);
