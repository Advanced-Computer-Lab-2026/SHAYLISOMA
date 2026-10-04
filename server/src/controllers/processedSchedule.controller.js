import { getProcessedSchedule } from '../services/processedSchedule.service.js';

export async function processedSchedule(req, res) {
  res.set('Cache-Control', 'no-store');
  res.json({ data: await getProcessedSchedule(req.user) });
}
