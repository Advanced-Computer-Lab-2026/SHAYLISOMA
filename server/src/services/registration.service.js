import { AcademicTerm } from '../models/AcademicTerm.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { User } from '../models/User.js';
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { AppError } from '../utils/AppError.js';
import { canViewSchedule } from './scheduleView.service.js';

// REQ-32: identity comes only from the authenticated session; this is a read-only view.
export async function getRegisteredCourses(viewer) {
  if (!viewer) throw new AppError(401, 'Please log in to continue');
  if (viewer.role !== ROLES.STUDENT)
    throw new AppError(403, 'Registration details are only available to students');
  const student = await User.findOne({ _id: viewer._id, role: ROLES.STUDENT }).select(
    'studentProfile.studentType studentProfile.workflowStatus',
  );
  if (!student) throw new AppError(404, 'Student not found');
  if (![STUDENT_TYPES.NORMAL, STUDENT_TYPES.ADVISING].includes(student.studentProfile?.studentType))
    throw new AppError(
      403,
      'Registration details are only available to Normal or Advising Students',
    );
  const term = await AcademicTerm.findOne({ isCurrent: true }).select('season academicYear');
  const schedule = term
    ? await StudentSchedule.findOne({ student: viewer._id, term: term._id })
        .select('source processedAt items.course')
        .populate('items.course', 'code name creditHours')
    : null;
  if (!canViewSchedule(viewer, student, schedule))
    throw new AppError(
      403,
      'Your schedule is not ready to view. Contact your Coordinator or Advisor',
    );

  const courses = new Map();
  for (const { course } of schedule?.items ?? []) {
    // Never present a misleading partial total when a course has been deleted or corrupted.
    if (
      !course?._id ||
      !course.code ||
      !Number.isFinite(course.creditHours) ||
      course.creditHours < 0
    )
      throw new AppError(
        409,
        'Registration contains unavailable course details. Contact your Coordinator or Advisor',
      );
    courses.set(String(course._id), {
      _id: course._id,
      code: course.code,
      name: course.name ?? '',
      creditHours: course.creditHours,
    });
  }
  const registeredCourses = [...courses.values()];
  return {
    term,
    hasSchedule: Boolean(schedule),
    courses: registeredCourses,
    totalCreditHours: registeredCourses.reduce((total, course) => total + course.creditHours, 0),
  };
}
