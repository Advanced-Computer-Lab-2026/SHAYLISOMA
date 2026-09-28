// Owner: Person 6 (Course offerings) — Reqs 22–27
import mongoose from 'mongoose';
import { MAJORS, values } from '../constants/enums.js';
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
  },
  schemaOptions(),
);

courseOfferingSchema.index({ course: 1, term: 1 }, { unique: true });
courseOfferingSchema.index({ term: 1, isPublished: 1 });

export const CourseOffering = mongoose.model('CourseOffering', courseOfferingSchema);
