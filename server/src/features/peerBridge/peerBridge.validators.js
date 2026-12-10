import { z } from 'zod';
import { PEER_BRIDGE_GRADES } from './peerBridge.constants.js';

export const updateSettingsSchema = z
  .strictObject({
    minimumTutorGrade: z.enum(PEER_BRIDGE_GRADES).optional(),
    minimumCompletedPeriods: z.number().int().min(1).max(20).optional(),
    maxConcurrentActiveSessions: z.number().int().min(1).max(100).optional(),
    challengingCourseGrade: z.enum(PEER_BRIDGE_GRADES).optional(),
  })
  .refine((settings) => Object.keys(settings).length > 0, 'Provide at least one setting to update');
