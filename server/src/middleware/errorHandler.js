import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

export function notFoundHandler(req, _res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Formats every error as `{ message, errors? }` (AGENTS.md §5.2).
 * Express 5 forwards errors thrown in async handlers here automatically.
 * Keep all 4 parameters: Express only treats a 4-argument middleware as an error handler.
 */
export function errorHandler(err, req, res, _next) {
  const { status, message, errors } = normalize(err);

  if (status === 503) {
    console.warn(`⚠️  ${req.method} ${req.originalUrl}: database unreachable (${err.name})`);
  } else if (status >= 500) {
    console.error(`💥 ${req.method} ${req.originalUrl}`, err);
  }

  res.status(status).json(errors ? { message, errors } : { message });
}

// The connection to MongoDB is lost (Wi-Fi drop, sleep, Atlas maintenance): not a bug in the request
const DB_UNREACHABLE = /^Mongo(ose)?(ServerSelection|Network|NetworkTimeout|NotConnected)Error$/;
function isDatabaseUnreachable(err) {
  return DB_UNREACHABLE.test(err?.name ?? '') || /buffering timed out/.test(err?.message ?? '');
}

function normalize(err) {
  if (err instanceof AppError) {
    return { status: err.status, message: err.message, errors: err.errors };
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return { status: 400, message: 'Please fix the highlighted fields', errors };
  }

  if (err instanceof mongoose.Error.CastError) {
    return { status: 400, message: `Invalid ${err.path}: ${err.value}` };
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyValue ?? {})[0] ?? 'value';
    const value = err.keyValue?.[field];
    return {
      status: 409,
      message: `A record with this ${field} already exists`,
      errors: [{ field, message: `"${value}" is already used` }],
    };
  }

  if (isDatabaseUnreachable(err)) {
    return {
      status: 503,
      message: "Can't reach the database right now. Check your internet connection and try again",
    };
  }

  if (err?.type === 'entity.parse.failed') {
    return { status: 400, message: 'The request body is not valid JSON' };
  }

  if (err?.type === 'entity.too.large') {
    return { status: 413, message: 'The request is too large' };
  }

  return {
    status: 500,
    message: env.isProduction
      ? 'Something went wrong. Please try again'
      : (err?.message ?? 'Unknown error'),
  };
}
