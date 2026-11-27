import * as homeService from '../services/home.service.js';

export async function getHome(req, res) {
  const data = await homeService.getHome(req.user);
  res.json({ data });
}
