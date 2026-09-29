// Owner: Person 6 (Course offerings) — one lecture / tutorial / lab GROUP of an offering.
// Seat changes MUST be atomic (see AGENTS.md §5.2 "Atomic seat updates").
import mongoose from 'mongoose';
import { DAYS, SLOT_TYPES, values } from '../constants/enums.js';
import { TIME_REGEX } from '../constants/rules.js';
import { noId, schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

const meetingSchema = new Schema(
  {
    day: { type: String, enum: values(DAYS), required: true },
    startTime: { type: String, required: true, match: [TIME_REGEX, 'Use HH:mm, e.g. 08:15'] },
    endTime: { type: String, required: true, match: [TIME_REGEX, 'Use HH:mm, e.g. 09:45'] },
    room: { type: String, trim: true, default: '' },
  },
  noId,
);

const slotSchema = new Schema(
  {
    offering: { type: Schema.Types.ObjectId, ref: 'CourseOffering', required: true },
    // copied from the offering so clash queries don't need a join
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    term: { type: Schema.Types.ObjectId, ref: 'AcademicTerm', required: true },
    type: { type: String, enum: values(SLOT_TYPES), required: true },
    groupNumber: { type: Number, required: true, min: 1 },
    meetings: {
      type: [meetingSchema],
      validate: [(m) => m.length > 0, 'A slot needs at least one meeting'],
    },
    capacity: { type: Number, required: true, min: 0 },
    assignedCount: { type: Number, default: 0, min: 0 },
  },
  schemaOptions(),
);

slotSchema.index({ offering: 1, type: 1, groupNumber: 1 }, { unique: true });
slotSchema.index({ term: 1, course: 1 });

// Never stored (Req 22: "system-calculated remaining capacity")
slotSchema.virtual('remainingCapacity').get(function () {
  return Math.max(0, (this.capacity ?? 0) - (this.assignedCount ?? 0));
});

export const Slot = mongoose.model('Slot', slotSchema);
