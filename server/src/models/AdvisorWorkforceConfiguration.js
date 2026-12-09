import mongoose from 'mongoose';
import { AVAILABILITY, MAX_CAPACITY, SPECIALIZATIONS } from '../services/advisorWorkforcePolicy.js';
import { noId, schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;
const leaveSchema = new Schema(
  {
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    reason: { type: String, maxlength: 300, default: '' },
  },
  noId,
);

// EF-40, EF-41: advisor ID is the primary key, so concurrent creates cannot duplicate settings.
const schema = new Schema(
  {
    _id: { type: Schema.Types.ObjectId, ref: 'User' },
    capacity: {
      type: Number,
      min: 1,
      max: MAX_CAPACITY,
      validate: (value) => value === null || Number.isInteger(value),
      default: null,
    },
    availability: { type: String, enum: AVAILABILITY, default: 'FULL' },
    specializations: [{ type: String, enum: SPECIALIZATIONS }],
    leaves: [leaveSchema],
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    revision: { type: Number, required: true },
  },
  schemaOptions(),
);

export const AdvisorWorkforceConfiguration = mongoose.model(
  'AdvisorWorkforceConfiguration',
  schema,
);
