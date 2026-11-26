import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { clearAuthCookie, verifyToken } from '../utils/token.js';
import { AUTH_COOKIE_NAME } from '../constants/rules.js';
import { ROLES } from '../constants/enums.js';

// Each browser tab sends its own session as `Authorization: Bearer <token>`, so different
// accounts can be open in different tabs (a student in one, an advisor in another). The httpOnly
// cookie is the fallback for requests without one.
const tabToken = (req) => {
  const header = req.get('authorization') ?? '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
};

const AUTH_TTL_MS = 1_500;
const authCache = new Map();
const authInFlight = new Map();

export function clearAuthCache() {
  authCache.clear();
  authInFlight.clear();
}

async function loadUserForRequest(req, userId) {
  if (req.method !== 'GET') clearAuthCache();
  if (process.env.NODE_ENV === 'test' || req.method !== 'GET') {
    return User.findById(userId);
  }
  const key = String(userId);
  const cached = authCache.get(key);
  if (cached && Date.now() - cached.at < AUTH_TTL_MS) {
    return cached.user;
  }
  if (!authInFlight.has(key)) {
    const pending = Promise.resolve(User.findById(userId))
      .then((user) => {
        if (user) authCache.set(key, { user, at: Date.now() });
        return user;
      })
      .finally(() => authInFlight.delete(key));
    authInFlight.set(key, pending);
  }
  return authInFlight.get(key);
}

/** The session token this request carries: the tab's token, else the cookie. */
export const readSessionToken = (req) => tabToken(req) ?? req.cookies?.[AUTH_COOKIE_NAME] ?? null;

/**
 * Requires a valid session (the tab's token or the cookie) and loads `req.user`.
 * Deactivated accounts are rejected on EVERY request, not only at login (Req 1, Req 10).
 */
export async function requireAuth(req, res, next) {
  const fromTab = tabToken(req);
  const token = fromTab ?? req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) throw new AppError(401, 'Please log in to continue');
  // A bad tab token must not clear the shared cookie that other tabs may be using
  const endSession = () => !fromTab && clearAuthCookie(res);

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    endSession();
    throw new AppError(401, 'Your session has expired. Please log in again');
  }

  const user = await loadUserForRequest(req, payload.sub);
  if (!user || !user.isActive) {
    endSession();
    throw new AppError(401, 'Your account is no longer active');
  }
  // REQ-2/3: a password reset or a logout bumps sessionVersion, which ends every older session
  if ((payload.v ?? 0) !== (user.sessionVersion ?? 0)) {
    endSession();
    throw new AppError(401, 'Your session has ended. Please log in again');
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

/**
 * REQ-11/12: advising data needs advising-system membership. A removed Advisor keeps the account
 * and their emails (REQ-13), but not the student lists, transcripts and drafts. Other roles pass.
 */
export function requireAdvisingMember(req, _res, next) {
  if (req.user?.role === ROLES.ADVISOR && !req.user.advisorProfile?.isInAdvisingSystem) {
    throw new AppError(
      403,
      'You are not in the advising system. Ask a coordinator to add you back',
    );
  }
  next();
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
