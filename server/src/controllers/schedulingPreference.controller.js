// REQ-57, REQ-58
import {
  getMyPreferences,
  getStudentPreferences,
  saveMyPreferences,
} from '../services/schedulingPreference.service.js';

// REQ-57
export async function saveMySchedulingPreferences(req, res) {
  const preference = await saveMyPreferences(req.user, req.body);

  res.status(200).json({
    message: 'Scheduling preferences saved successfully',
    data: preference,
  });
}

// REQ-57
export async function getMySchedulingPreferences(req, res) {
  const result = await getMyPreferences(req.user);

  res.status(200).json({ data: result });
}

// REQ-58
export async function getStudentSchedulingPreferences(req, res) {
  const result = await getStudentPreferences(req.user, req.params.id);

  res.status(200).json({ data: result });
}
