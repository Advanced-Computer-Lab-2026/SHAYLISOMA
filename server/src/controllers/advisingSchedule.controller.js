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
import * as actions from '../services/advisingScheduleActions.service.js';
import { getDraftSurvivability } from '../services/survivability.service.js';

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

// --- Person 8: REQ-71, 72, 75–82 (one action per request) ---
const params = (req) => req.valid.params;

// REQ-71
export async function addCourse(req, res) {
  res.status(201).json({
    data: await actions.addDraftCourse(params(req).id, req.user, req.valid.body),
    message: 'Course added to the draft. Choose its groups next',
  });
}

// REQ-72
export async function removeCourse(req, res) {
  res.json({
    data: await actions.removeDraftCourse(params(req).id, req.user, {
      courseId: params(req).courseId,
      version: req.valid.query.version,
    }),
    message: 'Course removed from the draft',
  });
}

// REQ-75
export async function courseSlots(req, res) {
  res.json({ data: await actions.getCourseSlots(params(req).id, req.user, params(req)) });
}

// REQ-76, REQ-77
export async function assignSlot(req, res) {
  const data = await actions.assignDraftSlot(params(req).id, req.user, {
    ...params(req),
    ...req.valid.body,
  });
  res.json({ data, message: data.changed ? 'Group changed' : 'Group assigned' });
}

// REQ-78
export async function removeSlot(req, res) {
  res.json({
    data: await actions.removeDraftSlot(params(req).id, req.user, {
      ...params(req),
      version: req.valid.query.version,
    }),
    message: 'Group removed',
  });
}

// REQ-79
export async function validation(req, res) {
  res.json({ data: await actions.getDraftValidation(params(req).id, req.user) });
}

// REQ-80
export async function markReady(req, res) {
  res.json({
    data: await actions.markReadyForReview(params(req).id, req.user, req.valid.body),
    message: 'Schedule sent to the student for review',
  });
}

// REQ-81
export async function processSchedule(req, res) {
  res.json({
    data: await actions.processSchedule(params(req).id, req.user, req.valid.body),
    message: 'Schedule processed',
  });
}

// REQ-82
export async function reopen(req, res) {
  res.json({
    data: await actions.reopenSchedule(params(req).id, req.user, req.valid.body),
    message: 'Schedule reopened',
  });
}

// Sprint 3 · Survivability score
export async function survivability(req, res) {
  res.json({
    data: await getDraftSurvivability(params(req).id, req.user, {
      add: req.valid.query.add?.split(',') ?? [],
    }),
  });
}
