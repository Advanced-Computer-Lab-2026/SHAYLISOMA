/**
 * The only error type services should throw on purpose.
 * errorHandler turns it into `{ message, errors? }` with the given HTTP status.
 *
 *   throw new AppError(409, 'This slot is full');
 *   throw new AppError(400, 'Please fix the highlighted fields', [{ field: 'code', message: 'Required' }]);
 */
export class AppError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    if (errors?.length) this.errors = errors;
  }
}

export const notFound = (what = 'Resource') => new AppError(404, `${what} not found`);
