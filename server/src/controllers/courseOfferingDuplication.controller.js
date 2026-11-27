import {
  duplicateCourseOfferings,
  previewCourseOfferingDuplication,
} from '../services/courseOfferingDuplication.service.js';

// REQ-24
export async function preview(req, res) {
  const result = await previewCourseOfferingDuplication(req.valid.query);
  res.json({ data: result });
}

// REQ-24
export async function duplicate(req, res) {
  const result = await duplicateCourseOfferings(req.valid.body);
  res.json({ data: result, message: 'Course offerings duplicated as unpublished drafts' });
}
