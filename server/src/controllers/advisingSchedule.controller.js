// REQ-58
import {
  createAdvisingDraft,
  getAdvisingSchedule,
  getAdvisingScheduleOptions,
  saveAdvisingSchedule,
} from '../services/advisingSchedule.service.js';
import {
  getAdvisingSummary,
  getEligibleCourses,
} from '../services/advisingEligibility.service.js';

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

// REQ-62
export async function create(req, res) {
  res.status(201).json({
    data: await createAdvisingDraft(req.valid.params.id, req.user),
    message: 'Draft schedule created',
  });
}

// REQ-70
export async function eligibleCourses(req, res) {
  res.json({ data: await getEligibleCourses(req.valid.params.id, req.user) });
}

// REQ-59
export async function summary(req, res) {
  res.json({ data: await getAdvisingSummary(req.valid.params.id, req.user) });
}
