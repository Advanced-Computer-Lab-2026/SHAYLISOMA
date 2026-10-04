import { User } from '../models/User.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { AppError } from '../utils/AppError.js';
import { canViewSchedule } from './scheduleView.service.js';
import { slotPopulation } from './scheduleTemplate.service.js';
import { validateScheduleSlots } from './scheduleValidation.js';

// REQ-49: processedAt plus the existing source/workflow visibility rules, never drafts.
export async function getProcessedSchedule(viewer) {
  if (!viewer) throw new AppError(401, 'Please log in to continue');
  if (
    viewer.role !== ROLES.STUDENT ||
    !Object.values(STUDENT_TYPES).includes(viewer.studentProfile?.studentType)
  )
    throw new AppError(403, 'Processed schedules are only available to students');
  const student = await User.findOne({ _id: viewer._id, role: ROLES.STUDENT }).select(
    'fullName studentProfile.studentId studentProfile.studentType studentProfile.workflowStatus',
  );
  if (!student) throw new AppError(404, 'Student not found');
  const term = await AcademicTerm.findOne({ isCurrent: true }).select('season academicYear');
  if (!term) return null;
  const schedule = await StudentSchedule.findOne({ student: viewer._id, term: term._id })
    .populate('items.course', 'code name lectureHours tutorialHours labHours')
    .populate({
      path: 'items.slots',
      options: { retainNullValues: true },
      populate: slotPopulation,
    });
  if (!schedule?.processedAt || !canViewSchedule(viewer, student, schedule)) return null;
  if (
    schedule.items.some(
      (item) =>
        !item.course ||
        !item.slots.length ||
        item.slots.some((slot) => !slot || String(slot.course?._id) !== String(item.course._id)),
    )
  )
    throw new AppError(
      409,
      'Processed schedule details are incomplete. Contact your Coordinator or Advisor',
    );
  try {
    validateScheduleSlots(
      schedule.items.flatMap((item) => item.slots),
      { term: term._id, complete: true },
    );
  } catch {
    throw new AppError(
      409,
      'Processed schedule needs validation. Contact your Coordinator or Advisor',
    );
  }
  return {
    student: { fullName: student.fullName, studentId: student.studentProfile.studentId },
    term: { season: term.season, academicYear: term.academicYear },
    processedAt: schedule.processedAt,
    items: schedule.items.map((item) => ({
      course: { code: item.course.code, name: item.course.name ?? '' },
      slots: item.slots.map((slot) => ({
        type: slot.type,
        groupNumber: slot.groupNumber,
        meetings: slot.meetings.map(({ day, startTime, endTime, room }) => ({
          day,
          startTime,
          endTime,
          room: room ?? '',
        })),
      })),
    })),
  };
}
