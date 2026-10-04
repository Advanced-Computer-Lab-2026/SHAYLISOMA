import { StudentSchedule } from '../models/StudentSchedule.js';
import { Slot } from '../models/Slot.js';
import { AppError } from '../utils/AppError.js';
import { getRegisteredCourses } from './registration.service.js';

// REQ-33: reuse registration ownership/visibility without changing REQ-32's contract.
export async function getRegisteredCourseDetails(viewer, courseId) {
  const registration = await getRegisteredCourses(viewer);
  const course = registration.courses.find((entry) => String(entry._id) === String(courseId));
  if (!course) throw new AppError(404, 'Course not found in your current registration');
  const schedule = await StudentSchedule.findOne({
    student: viewer._id,
    term: registration.term._id,
  }).select('items');
  const items = schedule?.items.filter((item) => String(item.course) === String(course._id)) ?? [];
  if (!items.length) throw new AppError(404, 'Course not found in your current registration');
  const slotIds = [...new Set(items.flatMap((item) => item.slots.map(String)))];
  const slots = await Slot.find({ _id: { $in: slotIds } }).select(
    'course term type groupNumber meetings',
  );
  // A dangling or mismatched reference must not silently show incomplete/another course's details.
  if (
    slots.length !== slotIds.length ||
    slots.some(
      (slot) =>
        String(slot.course) !== String(course._id) ||
        String(slot.term) !== String(registration.term._id),
    )
  )
    throw new AppError(
      409,
      'Assigned slot details are unavailable. Contact your Coordinator or Advisor',
    );
  return {
    course,
    slots: slots.map((slot) => ({
      _id: slot._id,
      type: slot.type,
      groupNumber: slot.groupNumber,
      meetings: slot.meetings.map((meeting) => ({
        day: meeting.day,
        startTime: meeting.startTime,
        endTime: meeting.endTime,
        room: meeting.room ?? '',
      })),
    })),
  };
}
