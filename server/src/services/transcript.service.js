import { Course } from '../models/Course.js';
import { CourseResult } from '../models/CourseResult.js';
import { User } from '../models/User.js';
import {
  RESULT_PERIODS,
  RESULT_STATUSES,
  ROLES,
  STUDENT_TYPES,
} from '../constants/enums.js';
import { AppError } from '../utils/AppError.js';

const PERIOD_ORDER = Object.values(RESULT_PERIODS);

const STUDENT_FIELDS = [
  'fullName',
  'email',
  'studentProfile.studentId',
  'studentProfile.studentType',
  'studentProfile.major',
  'studentProfile.currentSemester',
  'studentProfile.gpa',
  'studentProfile.completedHours',
  'studentProfile.academicStanding',
  'studentProfile.assignedAdvisor',
].join(' ');

function assertCanViewTranscript(viewer, studentId, student) {
  if (!viewer) {
    throw new AppError(401, 'Please log in to continue');
  }

  // REQ-54: students may only view their own academic history.
  if (viewer.role === ROLES.STUDENT) {
    if (String(viewer._id) !== String(studentId)) {
      throw new AppError(403, 'You may view only your own academic history');
    }

    return;
  }

  // REQ-54/55: Advisors work with Advising Students.
  // Person 9's REQ-53 explicitly allows an Advisor to open any Advising Student,
  // including another advisor's assigned students.
  if (viewer.role === ROLES.ADVISOR) {
    if (student.studentProfile?.studentType !== STUDENT_TYPES.ADVISING) {
      throw new AppError(403, 'Advisors may view only Advising Students');
    }

    return;
  }

  // Coordinators and Administrators may view student academic information.
  if (viewer.role === ROLES.COORDINATOR || viewer.role === ROLES.ADMIN) {
    return;
  }

  throw new AppError(403, 'You are not allowed to view academic history');
}

function serializeCourse(course) {
  if (!course) return null;

  return {
    _id: course._id,
    code: course.code,
    name: course.name,
    creditHours: course.creditHours,
    type: course.type,
    faculty: course.faculty,
    majors: course.majors,
    recommendedSemester: course.recommendedSemester,
    offeringSeasons: course.offeringSeasons,
    prerequisites: course.prerequisites,
  };
}

function serializeResult(result) {
  const course = serializeCourse(result.course);

  return {
    _id: result._id,
    academicYear: result.academicYear,
    period: result.period,
    grade: result.grade,
    status: result.status,
    creditHours: result.creditHours,
    course,
  };
}

function sortResults(results) {
  return [...results].sort((a, b) => {
    const yearComparison = String(a.academicYear).localeCompare(String(b.academicYear));

    if (yearComparison !== 0) return yearComparison;

    const periodComparison =
      PERIOD_ORDER.indexOf(a.period) - PERIOD_ORDER.indexOf(b.period);

    if (periodComparison !== 0) return periodComparison;

    return String(a.course?.code ?? '').localeCompare(String(b.course?.code ?? ''));
  });
}

function groupResultsByYearAndPeriod(results) {
  const grouped = {};

  for (const period of PERIOD_ORDER) {
    grouped[period] = [];
  }

  for (const result of results) {
    if (!grouped[result.period]) {
      grouped[result.period] = [];
    }

    grouped[result.period].push(result);
  }

  return grouped;
}

function groupResultsByAcademicYear(results) {
  const grouped = {};

  for (const result of results) {
    if (!grouped[result.academicYear]) {
      grouped[result.academicYear] = Object.fromEntries(
        PERIOD_ORDER.map((period) => [period, []]),
      );
    }

    grouped[result.academicYear][result.period].push(result);
  }

  return grouped;
}

// REQ-54 + REQ-55
export async function getTranscript(studentId, viewer, academicYear = null) {
  const student = await User.findOne({
    _id: studentId,
    role: ROLES.STUDENT,
  })
    .select(STUDENT_FIELDS)
    .populate({
      path: 'studentProfile.assignedAdvisor',
      select: 'fullName email',
    })
    .lean();

  if (!student) {
    throw new AppError(404, 'Student not found');
  }

  assertCanViewTranscript(viewer, studentId, student);

  const resultFilter = {
    student: studentId,
  };

  if (academicYear) {
    resultFilter.academicYear = academicYear;
  }

  const rawResults = await CourseResult.find(resultFilter)
    .populate(
      'course',
      'code name creditHours type faculty majors recommendedSemester offeringSeasons prerequisites',
    )
    .lean();

  const results = sortResults(rawResults.map(serializeResult));

  // PASSED courses are the courses already completed.
  const passedCourseIds = new Set(
    rawResults
      .filter((result) => result.status === RESULT_STATUSES.PASSED && result.course?._id)
      .map((result) => String(result.course._id)),
  );

  // REQ-54: current courses are represented by IN_PROGRESS results.
  const currentCourses = results.filter(
    (result) => result.status === RESULT_STATUSES.IN_PROGRESS,
  );

  // REQ-54: completed courses are represented by PASSED results.
  const completedCourses = results.filter(
    (result) => result.status === RESULT_STATUSES.PASSED,
  );

  // Failed and unattended results remain part of the academic history.
  const unsuccessfulCourses = results.filter(
    (result) =>
      result.status === RESULT_STATUSES.FAILED ||
      result.status === RESULT_STATUSES.UNATTENDED,
  );

  // The project's model contract says remaining courses are computed from
  // the curriculum and are never stored in MongoDB.
  const curriculumCourses = await Course.find({
    majors: student.studentProfile.major,
  })
    .select(
      'code name creditHours type faculty majors recommendedSemester offeringSeasons prerequisites',
    )
    .sort({ recommendedSemester: 1, code: 1 })
    .lean();

  const remainingCourses = curriculumCourses
    .filter((course) => !passedCourseIds.has(String(course._id)))
    .map(serializeCourse);

  const studentData = {
    _id: student._id,
    fullName: student.fullName,
    email: student.email,
    studentProfile: {
      studentId: student.studentProfile?.studentId,
      studentType: student.studentProfile?.studentType,
      major: student.studentProfile?.major,
      currentSemester: student.studentProfile?.currentSemester,
      gpa: student.studentProfile?.gpa ?? null,
      completedHours: student.studentProfile?.completedHours ?? 0,
      academicStanding: student.studentProfile?.academicStanding,
      assignedAdvisor: student.studentProfile?.assignedAdvisor ?? null,
    },
  };

  const data = {
    student: studentData,

    // REQ-54
    academicSummary: {
      gpa: student.studentProfile?.gpa ?? null,
      completedHours: student.studentProfile?.completedHours ?? 0,
      currentSemester: student.studentProfile?.currentSemester ?? null,
    },

    completedCourses,
    currentCourses,
    unsuccessfulCourses,
    remainingCourses,

    // REQ-54/55: all result records in chronological/period order.
    results,

    // REQ-55:
    // When an academicYear was supplied, this contains only that year's
    // Winter/Spring/Summer/First Makeup/Second Makeup buckets.
    transcript: academicYear
      ? groupResultsByYearAndPeriod(results)
      : groupResultsByAcademicYear(results),

    academicYear: academicYear ?? null,
  };

  return data;
}

// Convenience endpoint for the logged-in student.
export async function getMyTranscript(viewer, academicYear = null) {
  if (!viewer) {
    throw new AppError(401, 'Please log in to continue');
  }

  if (viewer.role !== ROLES.STUDENT) {
    throw new AppError(403, 'This endpoint is available only to students');
  }

  return getTranscript(viewer._id, viewer, academicYear);
}