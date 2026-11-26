import { z } from 'zod';
import { objectId, paginationQuery } from './common.validators.js';
import { Payment } from '../models/Payment.js';
import { DeferredCharge } from '../models/DeferredCharge.js';
// REQ-97, REQ-98: pagination only. Search, filters and client-selected owners are out of scope.
export const financialRecordsQuery = z.object(paginationQuery).strict();

const optionalText = (schema) =>
  z.preprocess(
    (value) => (typeof value === 'string' ? value.trim() || undefined : value),
    schema.optional(),
  );
const dateOnly = z
  .string()
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, 'Use YYYY-MM-DD')
  .refine((value) => {
    const date = new Date(value + 'T00:00:00.000Z');
    return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
  }, 'Enter a valid calendar date');
const storedValues = (field) => [
  ...new Set([
    ...Payment.schema.path(field).enumValues,
    ...DeferredCharge.schema.path(field).enumValues,
  ]),
];
// REQ-99, REQ-100: staff only; keep the REQ-97 pagination-only schema above unchanged.
export const staffFinancialRecordsQuery = z
  .object({
    ...paginationQuery,
    search: optionalText(z.string().max(100, 'Search must be 100 characters or fewer')),
    settlementOption: optionalText(z.enum(storedValues('settlementOption'))),
    status: optionalText(z.enum(storedValues('status'))),
    fromDate: optionalText(dateOnly),
    toDate: optionalText(dateOnly),
  })
  .strict()
  .superRefine((query, context) => {
    if (query.fromDate && query.toDate && query.fromDate > query.toDate)
      context.addIssue({
        code: 'custom',
        path: ['fromDate'],
        message: 'From date must be on or before To date',
      });
  });

// REQ-101: no client-controlled owner, amount, status or detail query overrides.
export const financialRecordParams = z
  .object({
    resource: z.enum(['payments', 'deferred-charges']),
    id: objectId,
  })
  .strict();
export const financialRecordDetailQuery = z.object({}).strict();

// REQ-102
export const financialReversalBody = z
  .object({ reason: z.string().trim().min(1).max(500) })
  .strict();

export const executeFinancialReversalBody = financialReversalBody.extend({
  reversalRequestId: objectId.optional(),
});

export const declineFinancialReversalBody = financialReversalBody.extend({
  reversalRequestId: objectId,
});
