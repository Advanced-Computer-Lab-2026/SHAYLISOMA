import mongoose from 'mongoose';
import { schemaOptions } from './schemaOptions.js';

// A single serial transaction participant protects cumulative allocation capacity.
const schema = new mongoose.Schema(
  {
    _id: String,
    revision: { type: Number, required: true },
  },
  schemaOptions(),
);
export const AdvisorAllocationFence = mongoose.model('AdvisorAllocationFence', schema);
