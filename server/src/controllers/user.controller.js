import * as userService from '../services/user.service.js';
import { clearAuthCookie } from '../utils/token.js';

export async function listUsers(req, res) {
  res.json(await userService.listUsers(req.valid.query));
}

export async function getUser(req, res) {
  res.json({ data: await userService.getUser(req.valid.params.id) });
}

export async function activateUser(req, res) {
  const user = await userService.setAccountActive(req.valid.params.id, true);
  res.json({ data: user, message: 'User account activated' });
}

export async function deactivateUser(req, res) {
  const user = await userService.setAccountActive(req.valid.params.id, false);
  // REQ-10: self-deactivation ends this browser's session immediately.
  if (String(user._id) === String(req.user._id)) clearAuthCookie(res);
  res.json({ data: user, message: 'User account deactivated' });
}
