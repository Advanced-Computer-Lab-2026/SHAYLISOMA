import { getOccupancy } from '../services/occupancy.service.js';

export async function showOccupancy(_req, res) {
  const data = await getOccupancy();
  res.set('Cache-Control', 'no-store').json({ data });
}
