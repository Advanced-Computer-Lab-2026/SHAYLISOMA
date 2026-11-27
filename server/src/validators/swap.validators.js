import { z } from 'zod';
import { objectId } from './common.validators.js';

const desiredGroupIds = z
  .array(objectId)
  .min(1, 'Select at least one desired group')
  .max(100, 'Select no more than 100 desired groups')
  .refine((ids) => new Set(ids.map((id) => id.toLowerCase())).size === ids.length, {
    message: 'Each desired group may be selected only once',
  });

// REQ-35: the client supplies only destination template IDs; current schedule data is server-owned.
export const createSwapRequestSchema = z.object({ desiredGroupIds }).strict();

// REQ-39
export const withdrawSwapParamsSchema = z.object({ id: objectId }).strict();

// REQ-37
export const completeSwapParamsSchema = z.object({ id: objectId }).strict();
