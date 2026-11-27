import { z } from 'zod';
import { REQUEST_STATUSES } from '../constants/enums.js';
import { objectId, paginationQuery } from './common.validators.js';

// REQ-86: UNSELECTED is a query sentinel matching null/missing, never a stored option.
export const extraHoursReviewQuery = z
  .object({
    ...paginationQuery,
    advisor: objectId.optional(),
    decision: z.enum(Object.values(REQUEST_STATUSES)).optional(),
    settlementOption: z.enum(['UNSELECTED', 'PAY_NOW', 'NEXT_INSTALLMENT']).optional(),
    settlementStatus: z
      .enum([
        'NOT_APPLICABLE',
        'AWAITING_PAYMENT_CHOICE',
        'PAID',
        'DEFERRED_TO_NEXT_INSTALLMENT',
        'FAILED',
        'CANCELLED',
        'REFUNDED',
      ])
      .optional(),
  })
  .strict();

// REQ-87: clients cannot set prices, settlement, actor, dates, or activate hours.
export const extraHoursDecisionBody = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED']),
    responseNote: z.string().trim().min(1, 'Provide a response note').max(2000),
  })
  .strict();
// REQ-90: selection only; callers cannot supply status, price, or student identity.
export const settlementOptionBody = z
  .object({
    settlementOption: z.enum(['PAY_NOW', 'NEXT_INSTALLMENT']),
  })
  .strict();

// REQ-88
export const approvedExtraHoursQuery = z.object(paginationQuery).strict();
