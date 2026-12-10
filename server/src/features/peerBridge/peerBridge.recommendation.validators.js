import { z } from 'zod';
import { objectId } from '../../validators/common.validators.js';

export const matchQuerySchema = z.object({
  courseId: objectId,
  duration: z.coerce
    .number()
    .pipe(z.union([z.literal(30), z.literal(60), z.literal(90)]))
    .default(30),
});
