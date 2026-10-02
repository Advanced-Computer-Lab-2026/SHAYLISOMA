// REQ-13: separate received-email storage; shared model addition needs its own PR.
import mongoose from 'mongoose';
import { schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;
const advisorEmailSchema = new Schema(
  {
    advisor: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    recipientEmail: { type: String, required: true, lowercase: true, trim: true, immutable: true },
    subject: { type: String, required: true, immutable: true },
    text: { type: String, required: true, immutable: true },
  },
  schemaOptions(),
);
advisorEmailSchema.index({ advisor: 1, createdAt: -1 });
export const AdvisorEmail = mongoose.model('AdvisorEmail', advisorEmailSchema);
