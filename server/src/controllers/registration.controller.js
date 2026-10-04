import { getRegisteredCourses } from '../services/registration.service.js';

export async function mine(req, res) {
  res.json({ data: await getRegisteredCourses(req.user) });
}
