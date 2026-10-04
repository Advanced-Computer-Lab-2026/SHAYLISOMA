import { getRegisteredCourseDetails } from '../services/registrationDetails.service.js';

export async function details(req, res) {
  res.json({ data: await getRegisteredCourseDetails(req.user, req.valid.params.id) });
}
