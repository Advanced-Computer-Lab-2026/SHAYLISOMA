import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { clearAuthCookie, verifyToken } from '../utils/token.js';
import { AUTH_COOKIE_NAME } from '../constants/rules.js';
import { ROLES } from '../constants/enums.js';

/**
 * Requires a valid session cookie and loads the user into `req.user`.
 * Deactivated accounts are rejected on EVERY request, not only at login (Req 1, Req 10).
 */
export async function requireAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) throw new AppError(401, 'Please log in to continue');

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    clearAuthCookie(res);
    throw new AppError(401, 'Your session has expired. Please log in again');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    clearAuthCookie(res);
    throw new AppError(401, 'Your account is no longer active');
  }
  // REQ-2: a password reset bumps sessionVersion, which ends every session opened before it
  if ((payload.v ?? 0) !== (user.sessionVersion ?? 0)) {
    clearAuthCookie(res);
    throw new AppError(401, 'Your password was changed. Please log in again');
  }

  req.user = user;
  next();
}

/** Allows only the listed roles: `requireRole(ROLES.ADMIN, ROLES.COORDINATOR)` */
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) throw new AppError(401, 'Please log in to continue');
    if (!roles.includes(req.user.role)) {
      throw new AppError(403, 'You do not have permission to do this');
    }
    next();
  };
}

/** Students only, optionally of a given type: `requireStudentType(STUDENT_TYPES.ADVISING)` */
export function requireStudentType(...studentTypes) {
  return (req, _res, next) => {
    if (!req.user) throw new AppError(401, 'Please log in to continue');
    const type = req.user.studentProfile?.studentType;
    if (req.user.role !== ROLES.STUDENT || (studentTypes.length && !studentTypes.includes(type))) {
      throw new AppError(403, 'This page is only available to the relevant students');
    }
    next();
  };
}
