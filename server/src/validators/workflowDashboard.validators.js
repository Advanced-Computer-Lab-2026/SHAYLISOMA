import { z } from 'zod';
import { STUDENT_TYPES, values } from '../constants/enums.js';
import { WORK_ITEM_TYPES } from '../constants/workflowDashboard.js';
import { objectId, paginationQuery } from './common.validators.js';

const blankAsUnset = (schema) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema);

export const workflowDashboardQuery = z.object({
  ...paginationQuery,
  search: blankAsUnset(z.string().trim().max(100).optional()),
  studentType: blankAsUnset(z.enum(values(STUDENT_TYPES)).optional()),
  advisor: blankAsUnset(objectId.optional()),
  requestType: blankAsUnset(z.enum(Object.keys(WORK_ITEM_TYPES)).optional()),
});
