import { z } from 'zod';

export const objectId = z
  .string({ error: 'An id is required' })
  .regex(/^[a-f\d]{24}$/i, 'This id is not valid');

/** `:id` route params: router.post('/:id/read', validate(idParamsSchema, 'params'), …) */
export const idParamsSchema = z.object({ id: objectId });

/** ?page=&limit= on list endpoints (the paginate() helper applies defaults and the max) */
export const paginationQuery = {
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
};
