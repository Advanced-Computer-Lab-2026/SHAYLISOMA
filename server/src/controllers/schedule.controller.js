import { assignTemplate } from '../services/scheduleAssignment.service.js';
import { getCurrentSchedule, listScheduleStudents } from '../services/scheduleView.service.js';
import { getScheduleSurvivability } from '../services/survivability.service.js';

export async function assign(req, res) {
  res.json({ data: await assignTemplate(req.body), message: 'Standard schedule assigned' });
}

export async function mine(req, res) {
  res.json({ data: await getCurrentSchedule(req.user._id, req.user) });
}
export async function get(req, res) {
  res.json({ data: await getCurrentSchedule(req.valid.params.id, req.user) });
}
export async function students(req, res) {
  res.json(await listScheduleStudents(req.user, req.valid.query));
}

// REQ-31: use the same visibility rules for the score and the underlying schedule.
export async function mySurvivability(req, res) {
  res.json({ data: await getScheduleSurvivability(req.user._id, req.user) });
}

export async function studentSurvivability(req, res) {
  res.json({ data: await getScheduleSurvivability(req.valid.params.id, req.user) });
}
