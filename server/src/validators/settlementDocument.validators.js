import { z } from 'zod';
import { objectId } from './common.validators.js';
// REQ-94: identity from the session and financial data from persistence only.
export const documentIdParams = z.object({ id: objectId }).strict();
export const documentRequestParams = z.object({ requestId: objectId }).strict();
export const documentQuery = z.object({}).strict();
