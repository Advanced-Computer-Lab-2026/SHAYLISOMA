import { z } from 'zod';
import { objectId } from './common.validators.js';
const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const allocationApproval = z
  .strictObject({
    snapshotId: hash,
    directCaseId: hash.optional(),
    sourceAdvisorId: objectId.optional(),
    reliefRequestId: objectId.optional(),
    recipientOverrides: z
      .array(
        z.strictObject({
          caseId: hash,
          recipientId: objectId,
          reason: z.string().trim().min(3).max(140),
        }),
      )
      .max(100)
      .optional(),
    caseIds: z
      .array(hash)
      .min(1)
      .max(100)
      .refine((ids) => new Set(ids).size === ids.length, 'Select each case once'),
    idempotencyKey: z.uuid(),
    hours: z.number().int().min(1).max(168),
    reason: z.string().trim().min(3).max(300),
  })
  .refine(
    (input) =>
      !input.directCaseId ||
      (!input.sourceAdvisorId &&
        input.caseIds.length === 1 &&
        input.caseIds[0] === input.directCaseId),
    'Direct approval must contain only the reviewed case',
  )
  .refine(
    (input) =>
      !input.reliefRequestId ||
      (!input.directCaseId && !input.sourceAdvisorId && !input.recipientOverrides?.length),
    'Coverage approval uses only recipients named by the author',
  )
  .refine((input) => {
    const overrides = input.recipientOverrides ?? [];
    return (
      new Set(overrides.map((row) => row.caseId)).size === overrides.length &&
      overrides.every(
        (row) =>
          input.caseIds.includes(row.caseId) && input.reason.length + row.reason.length + 13 <= 300,
      )
    );
  }, 'Each selected override needs a unique case and a combined reason of at most 300 characters');
export const delegationParams = z.strictObject({ id: objectId });
