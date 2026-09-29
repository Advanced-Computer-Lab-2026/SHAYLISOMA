import * as authService from '../services/auth.service.js';
import { clearAuthCookie, setAuthCookie, signToken } from '../utils/token.js';

// REQ-1
export async function login(req, res) {
  const user = await authService.login(req.body);
  setAuthCookie(res, signToken(user));
  res.json({ data: { user }, message: `Welcome back, ${user.firstName}` });
}

// REQ-3
export function logout(_req, res) {
  clearAuthCookie(res);
  res.json({ data: null, message: 'You have been logged out' });
}

export async function me(req, res) {
  const user = await authService.getCurrentUser(req.user._id);
  res.json({ data: { user } });
}
