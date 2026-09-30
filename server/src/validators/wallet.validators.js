import { z } from 'zod';
import { paginationQuery } from './common.validators.js';

// REQ-89
export const listTransactionsQuery = z.object(paginationQuery);
