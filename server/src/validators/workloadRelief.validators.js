import { z } from 'zod';
import { objectId } from './common.validators.js';

export const reliefCreate = z.strictObject({
  advisorId: objectId,
  category: z.enum(['GRADUATION_DRAFT', 'SCHEDULE_PREPARATION']).optional(),
  requestedPoints: z.number().int().min(1),
  explanation: z.string().trim().max(300).optional(),
});
export const reliefDecision = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('CANCEL') }),
  z.strictObject({
    action: z.literal('REQUEST_ADDITIONAL'),
    requestedPoints: z.number().int().min(1),
    explanation: z.string().trim().max(300).optional(),
  }),
  z.strictObject({ action: z.literal('DECLINE') }),
  z.strictObject({
    action: z.literal('AUTHORIZE'),
    drafts: z
      .array(
        z.strictObject({
          draftId: objectId,
          recipientId: objectId,
          version: z.number().int().positive(),
        }),
      )
      .min(1)
      .max(100)
      .refine(
        (rows) => new Set(rows.map((row) => row.draftId)).size === rows.length,
        'Select each draft once',
      ),
  }),
]);
export const historyQuery = z.strictObject({
  delegationId: objectId.optional(),
  search: z.string().trim().max(100).optional(),
  kind: z.enum(['SLOT_CHANGE', 'GRADUATION_DRAFT', 'SCHEDULE_PREPARATION']).optional(),
  status: z.enum(['COMPLETED', 'EXPIRED', 'REVOKED']).optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  overridden: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
});
