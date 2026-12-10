import mongoose from 'mongoose';
import { SLOT_TYPES, SCHEDULE_SOURCES, values } from '../constants/enums.js';
import { schemaOptions } from './schemaOptions.js';

// Capacity observations contain only the references needed to verify and deduplicate demand.
const { Schema } = mongoose;
const enrollmentDemandSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    term: { type: Schema.Types.ObjectId, ref: 'AcademicTerm', required: true },
    offering: { type: Schema.Types.ObjectId, ref: 'CourseOffering', required: true },
    component: { type: String, enum: values(SLOT_TYPES), required: true },
    source: { type: String, enum: values(SCHEDULE_SOURCES), required: true },
    scheduleVersion: { type: Number, min: 0, required: true },
    observedAt: { type: Date, required: true },
  },
  schemaOptions(),
);

enrollmentDemandSchema.index({ term: 1, offering: 1, component: 1, student: 1 }, { unique: true });

export const EnrollmentDemand = mongoose.model('EnrollmentDemand', enrollmentDemandSchema);
