import mongoose from 'mongoose';
import { REQUEST_STATUSES, values } from '../constants/enums.js';
import { schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

// REQ-40, REQ-41: fields agreed for P3; keep this model in a separate shared-model PR.
const slotChangeRequestSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    term: { type: Schema.Types.ObjectId, ref: 'AcademicTerm', required: true },
    schedule: { type: Schema.Types.ObjectId, ref: 'StudentSchedule', required: true },
    originalSlot: { type: Schema.Types.ObjectId, ref: 'Slot', required: true },
    preferenceNote: { type: String, trim: true, maxlength: 2000, default: '' },
    status: {
      type: String,
      enum: values(REQUEST_STATUSES),
      default: REQUEST_STATUSES.PENDING,
      required: true,
    },
    responseNote: { type: String, trim: true, maxlength: 2000, default: '' },
    respondedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    replacementSlot: { type: Schema.Types.ObjectId, ref: 'Slot', default: null },
  },
  schemaOptions(),
);

slotChangeRequestSchema.index({ student: 1, createdAt: -1, _id: -1 });

export const SlotChangeRequest = mongoose.model('SlotChangeRequest', slotChangeRequestSchema);
