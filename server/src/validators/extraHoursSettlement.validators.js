import { z } from 'zod';
// REQ-90/91: clients supply a choice, never an amount, student or payment status.
export const settlementBody = z.object({ method: z.enum(['WALLET', 'STRIPE']) }).strict();
export const emptySettlementBody = z.object({}).strict();
