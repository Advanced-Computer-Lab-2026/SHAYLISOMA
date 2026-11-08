import { z } from 'zod';
import { paginationQuery } from './common.validators.js';
// REQ-97, REQ-98: pagination only. Search, filters and client-selected owners are out of scope.
export const financialRecordsQuery = z.object(paginationQuery).strict();
