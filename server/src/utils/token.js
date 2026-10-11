import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AUTH_COOKIE_NAME, SESSION_TTL_HOURS } from '../constants/rules.js';

// `secure` (HTTPS only) follows the request: on plain http://localhost a secure cookie is
// dropped by some browsers (Safari), which would make logging in silently fail
const cookieOptions = (res) => ({
  httpOnly: true, // JavaScript in the browser can never read the token
  sameSite: 'lax',
  secure: env.isProduction && Boolean(res.req?.secure),
  path: '/',
});

export function signToken(user) {
  // `v` = the user's sessionVersion: a password reset bumps it and ends every older session
  return jwt.sign(
    { sub: String(user._id), role: user.role, v: user.sessionVersion ?? 0 },
    env.JWT_SECRET,
    {
      expiresIn: `${SESSION_TTL_HOURS}h`,
    },
  );
}

export function verifyToken(token) {
  return jwt.verify(token, env.JWT_SECRET);
}

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...cookieOptions(res),
    maxAge: SESSION_TTL_HOURS * 3600 * 1000,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, cookieOptions(res));
}
