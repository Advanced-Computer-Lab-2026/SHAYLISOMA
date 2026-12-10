import { AcademicTerm } from '../models/AcademicTerm.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { User } from '../models/User.js';
import {
  ROLES,
  STUDENT_TYPES,
  SCHEDULE_SOURCES,
  ADVISING_WORKFLOW_STATUSES as STATUS,
} from '../constants/enums.js';
import { AppError } from '../utils/AppError.js';
import { paginate, searchFilter } from '../utils/query.js';
import { slotPopulation } from './scheduleTemplate.service.js';
import { validateScheduleSlots } from './scheduleValidation.js';

const REVIEW_VISIBLE = new Set([
  STATUS.READY_FOR_STUDENT_REVIEW,
  STATUS.CHANGE_REQUEST_PENDING,
  STATUS.PENDING_APPROVAL,
  STATUS.AWAITING_PAYMENT_CHOICE,
  STATUS.DEFERRED_TO_NEXT_INSTALLMENT,
  STATUS.READY_TO_PROCESS,
]);

// REQ-31: deny before returning any schedule content. Staff view is read-only.
export function canViewSchedule(viewer, student, schedule) {
  if (viewer.role === ROLES.ADMIN || viewer.role === ROLES.COORDINATOR) return true;
  if (viewer.role === ROLES.ADVISOR)
    return student.studentProfile.studentType === STUDENT_TYPES.ADVISING;
  if (viewer.role !== ROLES.STUDENT || String(viewer._id) !== String(student._id)) return false;
  if (!schedule) return true; // Own empty state, without another student's information.
  if (student.studentProfile.studentType === STUDENT_TYPES.NORMAL) {
    return schedule.source === SCHEDULE_SOURCES.TEMPLATE && Boolean(schedule.processedAt);
  }
  if (schedule.source !== SCHEDULE_SOURCES.ADVISING) return false;
  const status = student.studentProfile.workflowStatus;
  return status === STATUS.PROCESSED
    ? Boolean(schedule.processedAt)
    : REVIEW_VISIBLE.has(status) && !schedule.processedAt;
}

export async function listScheduleStudents(viewer, query) {
  return paginate(
    User,
    {
      role: ROLES.STUDENT,
      ...searchFilter(query.search, ['fullName', 'email', 'studentProfile.studentId']),
      ...(query.major && { 'studentProfile.major': query.major }),
      ...(viewer.role === ROLES.ADVISOR
        ? { 'studentProfile.studentType': STUDENT_TYPES.ADVISING }
        : query.studentType && { 'studentProfile.studentType': query.studentType }),
    },
    {
      query,
      select:
        'fullName email studentProfile.studentId studentProfile.studentType studentProfile.major studentProfile.currentSemester',
    },
  );
}

// REQ-31: read the current term's persisted record, never rebuild it from a changed template.
export async function getCurrentSchedule(studentId, viewer) {
  if (viewer.role === ROLES.STUDENT && String(viewer._id) !== String(studentId))
    throw new AppError(403, 'You may view only your own schedule');
  const student = await User.findOne({ _id: studentId, role: ROLES.STUDENT }).select(
    'fullName studentProfile.studentId studentProfile.studentType studentProfile.major studentProfile.currentSemester studentProfile.workflowStatus',
  );
  if (!student) throw new AppError(404, 'Student not found');
  if (!canViewSchedule(viewer, student, null))
    throw new AppError(403, 'This schedule is not available to your role');
  const term = await AcademicTerm.findOne({ isCurrent: true }).select(
    'season academicYear startDate teachingStartDate teachingEndDate',
  );
  const schedule = term
    ? await StudentSchedule.findOne({ student: studentId, term: term._id })
        .populate('template', 'groupNumber tutorialNumber major semester')
        .populate('items.course', 'code name creditHours lectureHours tutorialHours labHours')
        .populate({ path: 'items.slots', populate: slotPopulation })
    : null;
  if (!canViewSchedule(viewer, student, schedule))
    throw new AppError(
      403,
      'Your schedule is not ready to view. Contact the Coordinator or your Advisor',
    );
  if (viewer.role === ROLES.STUDENT && schedule) {
    // Defense against inconsistent fixtures or stale "review ready" statuses. The
    // future advising validator still owns prerequisites, mandatory courses and approvals.
    if (
      schedule.items.some(
        (item) =>
          !item.course ||
          !item.slots.length ||
          item.slots.some((slot) => !slot || String(slot.course?._id) !== String(item.course._id)),
      )
    ) {
      throw new AppError(403, 'Your schedule is incomplete and is not ready to view');
    }
    try {
      validateScheduleSlots(
        schedule.items.flatMap((item) => item.slots),
        { term: term._id, complete: true },
      );
    } catch {
      throw new AppError(403, 'Your schedule needs validation before you can view it');
    }
  }
  return { student, term, schedule };
}
