import { z } from 'zod';
import { objectId } from './common.validators.js';
// REQ-91: amount, student, statuses and provider results are never client-controlled.
export const startPaymentBody = z.object({ method: z.enum(['WALLET', 'STRIPE']) }).strict();
export const emptyPaymentBody = z.object({}).strict();
export const paymentParams = z.object({ id: objectId }).strict();
export const requestPaymentParams = z.object({ requestId: objectId }).strict();
