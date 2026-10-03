import * as userService from '../services/user.service.js';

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
  const user = await userService.setAccountActive(req.valid.params.id, false, req.user._id);
  res.json({ data: user, message: 'User account deactivated' });
}
