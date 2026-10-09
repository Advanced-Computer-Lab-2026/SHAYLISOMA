// REQ-57, REQ-58
import { AcademicTerm } from '../models/AcademicTerm.js';
import { SchedulingPreference } from '../models/SchedulingPreference.js';
import { User } from '../models/User.js';
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { AppError } from '../utils/AppError.js';

function isBeforeDeadline(deadline) {
  return deadline && new Date() <= new Date(deadline);
}

async function getCurrentTerm() {
  const term = await AcademicTerm.findOne({ isCurrent: true }).select(
    'season academicYear advisingDeadline',
  );

  if (!term) {
    throw new AppError(409, 'There is no current academic term');
  }

  return term;
}

async function getAdvisingStudent(studentId) {
  const student = await User.findOne({
    _id: studentId,
    role: ROLES.STUDENT,
    'studentProfile.studentType': STUDENT_TYPES.ADVISING,
  }).select(
    'fullName email studentProfile.studentId studentProfile.studentType studentProfile.major studentProfile.currentSemester studentProfile.assignedAdvisor',
  );

  if (!student) {
    throw new AppError(404, 'Advising student not found');
  }

  return student;
}

function canViewStudentPreferences(viewer, studentId) {
  if (viewer.role === ROLES.ADMIN || viewer.role === ROLES.COORDINATOR) {
    return true;
  }

  // REQ-12: an advisor removed from the advising system no longer sees advising data
  if (viewer.role === ROLES.ADVISOR) {
    return Boolean(viewer.advisorProfile?.isInAdvisingSystem);
  }

  return (
    viewer.role === ROLES.STUDENT &&
    String(viewer._id) === String(studentId)
  );
}

// REQ-57: Advising Students can create or update their own preferences
// before the current term's advising deadline.
export async function saveMyPreferences(viewer, input) {
  if (viewer.role !== ROLES.STUDENT) {
    throw new AppError(
      403,
      'Only students can submit scheduling preferences',
    );
  }

  const student = await getAdvisingStudent(viewer._id);
  const term = await getCurrentTerm();

  if (!isBeforeDeadline(term.advisingDeadline)) {
    throw new AppError(
      409,
      'The advising deadline has passed. Scheduling preferences can no longer be updated',
    );
  }

  const preference = await SchedulingPreference.findOneAndUpdate(
    {
      student: student._id,
      term: term._id,
    },
    {
      $set: {
        items: input.items,
        note: input.note ?? '',
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    },
  );

  return preference;
}

// REQ-57: Students can retrieve their own current-term preferences.
export async function getMyPreferences(viewer) {
  if (viewer.role !== ROLES.STUDENT) {
    throw new AppError(
      403,
      'Only students can view their own scheduling preferences',
    );
  }

  const student = await getAdvisingStudent(viewer._id);
  const term = await getCurrentTerm();

  const preference = await SchedulingPreference.findOne({
    student: student._id,
    term: term._id,
  });

  return {
    term,
    preference,
  };
}

// REQ-58: Advisor/Coordinator/Admin can view an Advising Student's
// latest submitted preferences for the current term.
export async function getStudentPreferences(viewer, studentId) {
  if (!canViewStudentPreferences(viewer, studentId)) {
    throw new AppError(
      403,
      'You are not allowed to view this student’s scheduling preferences',
    );
  }

  if (
    viewer.role === ROLES.STUDENT &&
    String(viewer._id) !== String(studentId)
  ) {
    throw new AppError(
      403,
      'You may view only your own scheduling preferences',
    );
  }

  const student = await getAdvisingStudent(studentId);
  const term = await getCurrentTerm();

  const preference = await SchedulingPreference.findOne({
    student: student._id,
    term: term._id,
  });

  return {
    student,
    term,
    preference,
  };
}