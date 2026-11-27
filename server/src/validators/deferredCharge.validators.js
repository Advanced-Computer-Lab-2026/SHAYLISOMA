import { z } from 'zod';
import { objectId } from './common.validators.js';
// REQ-92: client supplies only the preview being acknowledged, never money or ownership.
export const deferredChargeParams = z.object({ requestId: objectId }).strict();
export const deferralPreviewQuery = z.object({}).strict();
export const confirmDeferralBody = z
  .object({
    installmentId: objectId,
    previewVersion: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();
