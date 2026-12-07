import { getCourseDemand } from '../services/courseDemand.service.js';

export async function showCourseDemand(_req, res) {
  const data = await getCourseDemand();
  res.set('Cache-Control', 'no-store').json({ data });
}
