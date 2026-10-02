import { z } from 'zod';
import { paginationQuery } from './common.validators.js';

export const listAdvisorEmailsQuery = z.strictObject(paginationQuery);
