import { z } from 'zod';
import { objectId, paginationQuery } from './common.validators.js';

const content = {
  terms: z.array(objectId).max(3),
  items: z.array(z.strictObject({ course: objectId, term: objectId })).max(100),
  exitExamRequest: objectId.nullable().default(null),
};
export const createPlanBody = z.strictObject({ student: objectId, ...content });
export const savePlanBody = z.strictObject({
  ...content,
  version: z.number().int().positive(),
  preserveCoverageConsent: z.boolean().optional(),
});
export const versionBody = z.strictObject({ version: z.number().int().positive() });
export const exitRequestBody = z.strictObject({
  student: objectId,
  course: objectId,
  terms: z.array(objectId).length(3),
  reason: z.string().trim().min(1).max(3000),
});
export const decisionBody = z.strictObject({
  ...versionBody.shape,
  decision: z.enum(['APPROVED', 'REJECTED']),
  responseNote: z.string().trim().min(1).max(3000),
});
export const listQuery = z.strictObject({ ...paginationQuery });

// REQ-110/111/112: drafts are never a Coordinator filter option.
export const planListQuery = z
  .strictObject({
    ...paginationQuery,
    status: z.enum(['SUBMITTED', 'ACCEPTED']).optional(),
    advisor: objectId.optional(),
    search: z.string().trim().max(200).optional(),
    submittedFrom: z.iso.date().optional(),
    submittedTo: z.iso.date().optional(),
  })
  .refine((q) => !q.submittedFrom || !q.submittedTo || q.submittedFrom <= q.submittedTo, {
    path: ['submittedTo'],
    message: 'Submission end date must be on or after the start date',
  });

// REQ-113: APPROVED is review history; ACCEPTED is the resulting plan status.
export const planDecisionBody = decisionBody;
