import { z } from 'zod';
import { objectId } from './common.validators.js';

// REQ-24
export const duplicateCourseOfferingsSchema = z
  .object({
    sourceTermId: objectId,
    targetTermId: objectId,
  })
  .refine((input) => input.sourceTermId !== input.targetTermId, {
    message: 'Choose a different target term from the source term',
    path: ['targetTermId'],
  });
