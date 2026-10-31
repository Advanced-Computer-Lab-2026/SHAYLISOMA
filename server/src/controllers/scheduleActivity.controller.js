import { listScheduleActivities } from '../services/scheduleActivity.service.js';

// REQ-123–125
export async function list(req, res) {
  res.json(await listScheduleActivities(req.valid.query));
}
