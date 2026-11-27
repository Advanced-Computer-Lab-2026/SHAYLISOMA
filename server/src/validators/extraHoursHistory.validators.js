import { z } from 'zod';
import { paginationQuery } from './common.validators.js';

export const historyQuery = z.strictObject(paginationQuery);
export const withdrawalBody = z.strictObject({});
