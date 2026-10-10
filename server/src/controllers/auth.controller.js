import { env } from '../config/env.js';
import { readSessionToken } from '../middleware/auth.js';
import * as authService from '../services/auth.service.js';
import { clearAuthCookie, setAuthCookie, signToken } from '../utils/token.js';

// REQ-1
export async function login(req, res) {
  const user = await authService.login(req.body);
  const token = signToken(user);
  setAuthCookie(res, token);
  // Development only: the client keeps this per tab so each tab can hold its own account
  const tabSession = env.isProduction ? {} : { tabToken: token };
  res.json({ data: { user, ...tabSession }, message: `Welcome back, ${user.firstName}` });
}

// REQ-3: the token stops working on the server too, so a copy of it can't be reused
export async function logout(req, res) {
  await authService.logout(readSessionToken(req));
  clearAuthCookie(res);
  res.json({ data: null, message: 'You have been logged out' });
}

export async function me(req, res) {
  const user = await authService.getCurrentUser(req.user._id);
  res.json({ data: { user } });
}

// REQ-2 (step 1): same answer whether or not the email has an account
export async function forgotPassword(req, res) {
  await authService.requestPasswordReset(req.body.email);
  res.json({
    data: null,
    message: 'If this email belongs to an active account, a 6-digit code is on its way',
  });
}

// REQ-2 (step 2)
export async function resetPassword(req, res) {
  await authService.resetPassword(req.body);
  clearAuthCookie(res); // start fresh: log in with the new password
  res.json({ data: null, message: 'Your password has been reset. Log in with your new password' });
}
