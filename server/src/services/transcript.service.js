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
import { excludeApprovedMandatoryRemovalCandidates } from './mandatoryCourseRemovalExceptions.service.js';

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
      throw new AppError(
        403,
        'You may view only your own academic history',
      );
    }

    return;
  }

  // REQ-54/55: Advisors work with Advising Students.
  if (viewer.role === ROLES.ADVISOR) {
    if (
      student.studentProfile?.studentType !==
      STUDENT_TYPES.ADVISING
    ) {
      throw new AppError(
        403,
        'Advisors may view only Advising Students',
      );
    }

    return;
  }

  if (
    viewer.role === ROLES.COORDINATOR ||
    viewer.role === ROLES.ADMIN
  ) {
    return;
  }

  throw new AppError(
    403,
    'You are not allowed to view academic history',
  );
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
  return {
    _id: result._id,
    academicYear: result.academicYear,
    period: result.period,
    grade: result.grade,
    status: result.status,
    creditHours: result.creditHours,
    course: serializeCourse(result.course),
  };
}

function sortResults(results) {
  return [...results].sort((a, b) => {
    const yearComparison = String(a.academicYear).localeCompare(
      String(b.academicYear),
    );

    if (yearComparison !== 0) {
      return yearComparison;
    }

    const periodComparison =
      PERIOD_ORDER.indexOf(a.period) -
      PERIOD_ORDER.indexOf(b.period);

    if (periodComparison !== 0) {
      return periodComparison;
    }

    return String(a.course?.code ?? '').localeCompare(
      String(b.course?.code ?? ''),
    );
  });
}

function groupResultsByYearAndPeriod(results) {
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

function groupResultsByPeriod(results) {
  const grouped = Object.fromEntries(
    PERIOD_ORDER.map((period) => [period, []]),
  );

  for (const result of results) {
    if (!grouped[result.period]) {
      grouped[result.period] = [];
    }

    grouped[result.period].push(result);
  }

  return grouped;
}

// REQ-61: failed and unattended courses are mandatory, once per course (latest attempt), and
// not after the student has passed the course on a later attempt. Takes the WHOLE history.
export function mandatoryCandidates(allResults) {
  const passed = new Set(
    allResults
      .filter((result) => result.status === RESULT_STATUSES.PASSED && result.course?._id)
      .map((result) => String(result.course._id)),
  );
  const latestByCourse = new Map();
  for (const result of sortResults(allResults)) {
    const courseId = result.course?._id && String(result.course._id);
    if (
      courseId &&
      !passed.has(courseId) &&
      [RESULT_STATUSES.FAILED, RESULT_STATUSES.UNATTENDED].includes(result.status)
    )
      latestByCourse.set(courseId, result);
  }
  return [...latestByCourse.values()];
}

async function buildTranscriptData(
  student,
  results,
  curriculumCourses,
  academicYear,
  allResults,
) {
  const unsuccessfulCourses = results.filter(
    (result) =>
      result.status === RESULT_STATUSES.FAILED ||
      result.status === RESULT_STATUSES.UNATTENDED,
  );

  // REQ-61: from the whole history, even when one academic year is selected
  const mandatoryCourseCandidates = await excludeApprovedMandatoryRemovalCandidates(
    student._id,
    mandatoryCandidates(allResults),
  );

  // REQ-54: the history sections cover every year; only the transcript (REQ-55) is per year
  const completedCourses = allResults.filter(
    (result) => result.status === RESULT_STATUSES.PASSED,
  );

  const currentCourses = allResults.filter(
    (result) => result.status === RESULT_STATUSES.IN_PROGRESS,
  );

  // REQ-55: every attended year, newest first, so a year selector keeps all its options
  const academicYears = [
    ...new Set(allResults.map((result) => result.academicYear).filter(Boolean)),
  ].sort((a, b) => b.localeCompare(a));

  const studentData = {
    _id: student._id,
    fullName: student.fullName,
    email: student.email,
    studentProfile: {
      studentId: student.studentProfile?.studentId,
      studentType: student.studentProfile?.studentType,
      major: student.studentProfile?.major,
      currentSemester:
        student.studentProfile?.currentSemester,
      gpa: student.studentProfile?.gpa ?? null,
      completedHours:
        student.studentProfile?.completedHours ?? 0,
      academicStanding:
        student.studentProfile?.academicStanding ?? null,
      assignedAdvisor:
        student.studentProfile?.assignedAdvisor ?? null,
    },
  };

  const remainingCourses = curriculumCourses.map(
    serializeCourse,
  );

  return {
    student: studentData,

    academicSummary: {
      gpa: student.studentProfile?.gpa ?? null,
      completedHours:
        student.studentProfile?.completedHours ?? 0,
      currentSemester:
        student.studentProfile?.currentSemester ?? null,
      academicStanding:
        student.studentProfile?.academicStanding ?? null,
    },

    completedCourses,
    currentCourses,
    unsuccessfulCourses,

    // REQ-61
    mandatoryCourseCandidates,

    remainingCourses,

    results,

    transcript: academicYear
      ? groupResultsByPeriod(results)
      : groupResultsByYearAndPeriod(results),

    academicYear: academicYear ?? null,
    academicYears,
  };
}

// REQ-54 + REQ-55 + REQ-61
export async function getTranscript(
  studentId,
  viewer,
  academicYear = null,
) {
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

  const results = sortResults(
    rawResults.map(serializeResult),
  );

  /*
   * We need the complete academic history when calculating
   * remaining courses.
   *
   * Example:
   * A student passed CSEN 201 in 2025/2026.
   * The user selects 2026/2027.
   * CSEN 201 must STILL be excluded from remaining courses.
   */
  const allResults = academicYear
    ? await CourseResult.find({
        student: studentId,
      })
        .populate(
          'course',
          'code name creditHours type faculty majors recommendedSemester offeringSeasons prerequisites',
        )
        .lean()
    : rawResults;

  // REQ-54: remaining = not passed and not being taken right now
  const doneOrCurrentCourseIds = new Set(
    allResults
      .filter(
        (result) =>
          [RESULT_STATUSES.PASSED, RESULT_STATUSES.IN_PROGRESS].includes(result.status) &&
          result.course?._id,
      )
      .map((result) => String(result.course._id)),
  );

  const curriculumCourses = await Course.find({
    majors: student.studentProfile.major,
  })
    .select(
      'code name creditHours type faculty majors recommendedSemester offeringSeasons prerequisites',
    )
    .sort({
      recommendedSemester: 1,
      code: 1,
    })
    .lean();

  const remainingCurriculum = curriculumCourses.filter(
    (course) =>
      !doneOrCurrentCourseIds.has(String(course._id)),
  );

  return buildTranscriptData(
    student,
    results,
    remainingCurriculum,
    academicYear,
    academicYear ? allResults.map(serializeResult) : results,
  );
}

// Convenience endpoint for the logged-in student.
export async function getMyTranscript(
  viewer,
  academicYear = null,
) {
  if (!viewer) {
    throw new AppError(401, 'Please log in to continue');
  }

  if (viewer.role !== ROLES.STUDENT) {
    throw new AppError(
      403,
      'This endpoint is available only to students',
    );
  }

  return getTranscript(
    viewer._id,
    viewer,
    academicYear,
  );
}
