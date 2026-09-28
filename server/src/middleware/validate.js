import { AppError } from '../utils/AppError.js';

/**
 * Validates part of the request with a zod schema.
 *
 *   router.post('/', validate(createCourseSchema), controller.create);          // body
 *   router.get('/', validate(listCoursesQuery, 'query'), controller.list);      // query string
 *
 * The parsed (cleaned, coerced) values are available as:
 *   - req.body            (body is replaced with the parsed data)
 *   - req.valid.query     (Express 5 makes req.query read-only)
 *   - req.valid.params
 */
export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      throw new AppError(400, 'Please fix the highlighted fields', errors);
    }
    req.valid = { ...req.valid, [source]: result.data };
    if (source === 'body') req.body = result.data;
    next();
  };
}
