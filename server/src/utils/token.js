import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AUTH_COOKIE_NAME, SESSION_TTL_HOURS } from '../constants/rules.js';

const cookieOptions = {
  httpOnly: true, // JavaScript in the browser can never read the token
  sameSite: 'lax',
  secure: env.isProduction,
  path: '/',
};

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.JWT_SECRET, {
    expiresIn: `${SESSION_TTL_HOURS}h`,
  });
}

export function verifyToken(token) {
  return jwt.verify(token, env.JWT_SECRET);
}

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...cookieOptions,
    maxAge: SESSION_TTL_HOURS * 3600 * 1000,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, cookieOptions);
}
