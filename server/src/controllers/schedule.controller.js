import { assignTemplate } from '../services/scheduleAssignment.service.js';
import { getCurrentSchedule, listScheduleStudents } from '../services/scheduleView.service.js';
import { getMySurvivability } from '../services/survivability.service.js';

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

// Sprint 3 · Survivability score
export async function mySurvivability(req, res) {
  res.json({ data: await getMySurvivability(req.user) });
}
