import { z } from 'zod';
import { objectId } from './common.validators.js';

// REQ-14: clients may change only the advisor reference.
export const assignAdvisorSchema = z.strictObject({ advisorId: objectId });
