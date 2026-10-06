// REQ-58
import {
  getAdvisingSchedule,
  getAdvisingScheduleOptions,
  saveAdvisingSchedule,
} from '../services/advisingSchedule.service.js';

export async function get(req, res) {
  res.json({
    data: await getAdvisingSchedule(
      req.valid.params.id,
      req.user,
    ),
  });
}

// REQ-58
export async function save(req, res) {
  res.json({
    data: await saveAdvisingSchedule(
      req.valid.params.id,
      req.user,
      req.valid.body,
    ),
    message: 'Advising schedule saved',
  });
}

// REQ-58
export async function options(req, res) {
  res.json({
    data: await getAdvisingScheduleOptions(
      req.valid.params.id,
      req.user,
    ),
  });
}