// Owner: Person 7 — which courses an advising student may take (REQ-70) and their advising
// summary with bachelor-project eligibility (REQ-59).
import { Course } from '../models/Course.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { CourseResult } from '../models/CourseResult.js';
import { User } from '../models/User.js';
import {
  ACADEMIC_STANDING,
  COURSE_TYPES,
  RESULT_STATUSES,
  ROLES,
  STUDENT_TYPES,
} from '../constants/enums.js';
import {
  CREDIT_HOUR_ALLOWANCE,
  creditHourAllowance,
  PROBATION_GPA_THRESHOLD,
} from '../constants/rules.js';
import { AppError } from '../utils/AppError.js';
import { mandatoryCandidates } from './transcript.service.js';
import { excludeApprovedMandatoryRemovalCandidates } from './mandatoryCourseRemovalExceptions.service.js';
import {
  assertStaffViewer,
  getAdvisingStudent,
  getCurrentTerm,
} from './advisingSchedule.service.js';

// Why a course is not eligible, checked in this order (the first one that applies is shown)
export const INELIGIBLE_REASONS = Object.freeze({
  COMPLETED: 'COMPLETED',
  IN_PROGRESS: 'IN_PROGRESS',
  NOT_OFFERED_IN_SEASON: 'NOT_OFFERED_IN_SEASON',
  NO_PUBLISHED_OFFERING: 'NO_PUBLISHED_OFFERING',
  LATER_SEMESTER: 'LATER_SEMESTER',
  MISSING_PREREQUISITES: 'MISSING_PREREQUISITES',
});

const COURSE_FIELDS =
  'code name creditHours type majors recommendedSemester offeringSeasons prerequisites';

const serializeCourse = (course) => ({
  _id: course._id,
  code: course.code,
  name: course.name,
  creditHours: course.creditHours,
  type: course.type,
  recommendedSemester: course.recommendedSemester,
  offeringSeasons: course.offeringSeasons,
  prerequisites: course.prerequisites ?? [],
});

/**
 * REQ-70: the courses, other than the mandatory ones (REQ-63), that an advising student may take
 * in the draft's term. Completed courses, unmet prerequisites and courses not offered in the
 * term's season are excluded; "semester progression" means the published offering is open to
 * the student's major at or below their current semester. Excluded courses come back with their
 * reason so the advisor (and a reviewer) can see why.
 */
export async function getEligibleCourses(studentId, viewer) {
  assertStaffViewer(viewer);
  return loadEligibleCourses(studentId, viewer.scheduleTerm);
}

// REQ-91: internal settlement evaluation; HTTP callers still use the guarded entry above.
export async function loadEligibleCourses(studentId, scheduleTerm = null) {
  const [student, term] = await Promise.all([
    getAdvisingStudent(studentId),
    getCurrentTerm(null, scheduleTerm),
  ]);
  const { major, currentSemester } = student.studentProfile;

  const [results, offerings, curriculum] = await Promise.all([
    CourseResult.find({ student: student._id })
      .populate('course', 'code')
      .select('course status academicYear period')
      .lean(),
    CourseOffering.find({
      term: term._id,
      isPublished: true,
      eligibleGroups: { $elemMatch: { major } },
    })
      .populate('course', COURSE_FIELDS)
      .select('course eligibleGroups')
      .lean(),
    Course.find({ majors: major }).select(COURSE_FIELDS).lean(),
  ]);
  const codesWith = (status) =>
    new Set(
      results
        .filter((result) => result.status === status)
        .map((result) => result.course?.code)
        .filter(Boolean),
    );
  const passedCodes = codesWith(RESULT_STATUSES.PASSED);
  const inProgressCodes = codesWith(RESULT_STATUSES.IN_PROGRESS);
  const activeMandatory = await excludeApprovedMandatoryRemovalCandidates(
    student._id,
    mandatoryCandidates(results),
  );
  const mandatoryIds = new Set(activeMandatory.map((result) => String(result.course._id)));

  // The earliest semester of the major each offered course is open to (e.g. CS takes DMET 502 in 7)
  const openFrom = new Map();
  for (const offering of offerings) {
    if (!offering.course) continue;
    const semesters = offering.eligibleGroups
      .filter((group) => group.major === major)
      .map((group) => group.semester);
    openFrom.set(String(offering.course._id), Math.min(...semesters));
  }

  // The student's curriculum, plus anything offered to the major (e.g. electives)
  const courses = new Map(curriculum.map((course) => [String(course._id), course]));
  for (const offering of offerings) {
    if (offering.course) courses.set(String(offering.course._id), offering.course);
  }

  const eligible = [];
  const excluded = [];
  for (const [courseId, course] of courses) {
    if (mandatoryIds.has(courseId)) continue; // listed with the mandatory courses (REQ-61/63)

    const missingPrerequisites = (course.prerequisites ?? []).filter(
      (code) => !passedCodes.has(code),
    );
    let reason = null;
    if (passedCodes.has(course.code)) reason = INELIGIBLE_REASONS.COMPLETED;
    else if (inProgressCodes.has(course.code)) reason = INELIGIBLE_REASONS.IN_PROGRESS;
    else if (!(course.offeringSeasons ?? []).includes(term.season))
      reason = INELIGIBLE_REASONS.NOT_OFFERED_IN_SEASON;
    else if (!openFrom.has(courseId)) reason = INELIGIBLE_REASONS.NO_PUBLISHED_OFFERING;
    else if (openFrom.get(courseId) > currentSemester) reason = INELIGIBLE_REASONS.LATER_SEMESTER;
    else if (missingPrerequisites.length) reason = INELIGIBLE_REASONS.MISSING_PREREQUISITES;

    const entry = { ...serializeCourse(course), semester: openFrom.get(courseId) ?? null };
    if (reason) excluded.push({ ...entry, reason, missingPrerequisites });
    else eligible.push(entry);
  }

  const bySemesterThenCode = (a, b) =>
    (a.semester ?? a.recommendedSemester ?? 99) - (b.semester ?? b.recommendedSemester ?? 99) ||
    a.code.localeCompare(b.code);
  eligible.sort(bySemesterThenCode);
  excluded.sort(bySemesterThenCode);

  return {
    term: { _id: term._id, season: term.season, academicYear: term.academicYear },
    student: { _id: student._id, major, currentSemester },
    eligible,
    excluded,
  };
}

// --- REQ-59: advising summary and bachelor-project eligibility ---

// "All English courses including RPW" (curriculum sheet). The Course model has no language flag,
// so the four English courses are named by code.
export const ENGLISH_COURSE_CODES = Object.freeze(['SM 101', 'AS 102', 'CPS 402', 'RPW 401']);
const BACHELOR_REQUIRED_UP_TO_SEMESTER = 6;
const BACHELOR_MAX_FAILED_COURSES = 2;
// The curriculum sheet lists DMET 502 under semester 5 for DMET and semester 7 for CS
const SEMESTER_FOR_MAJOR = Object.freeze({ 'DMET 502': { CS: 7 } });

const semesterOf = (course, major) =>
  SEMESTER_FOR_MAJOR[course.code]?.[major] ?? course.recommendedSemester;

const listCodes = (codes, max = 6) =>
  codes.length > max
    ? `${codes.slice(0, max).join(', ')} and ${codes.length - max} more`
    : codes.join(', ');

/**
 * REQ-59: a student may take the bachelor project after completing every semester 1–6 course of
 * their major and all English courses including RPW. One or two FAILED semester 1–6 courses are
 * still allowed when all English courses are complete; unattended or not-yet-taken courses are
 * not (the sheet keeps "failed" and "unattended" apart, e.g. in the advising reasons).
 * `curriculum` is the major's courses, `results` the student's whole history (course populated).
 */
export function bachelorEligibility(major, curriculum, results) {
  const codesWith = (status) =>
    new Set(
      results
        .filter((result) => result.status === status)
        .map((result) => result.course?.code)
        .filter(Boolean),
    );
  const passed = codesWith(RESULT_STATUSES.PASSED);
  const everFailed = codesWith(RESULT_STATUSES.FAILED);

  const required = curriculum
    .filter(
      (course) =>
        course.type !== COURSE_TYPES.ELECTIVE &&
        semesterOf(course, major) <= BACHELOR_REQUIRED_UP_TO_SEMESTER,
    )
    .sort((a, b) => semesterOf(a, major) - semesterOf(b, major) || a.code.localeCompare(b.code));
  const missing = required.filter((course) => !passed.has(course.code));
  // English courses are always required and reported on their own line, not counted again here
  const otherMissing = missing.filter((course) => !ENGLISH_COURSE_CODES.includes(course.code));
  const failedCourses = otherMissing
    .filter((course) => everFailed.has(course.code))
    .map((course) => course.code);
  const incompleteCourses = otherMissing
    .filter((course) => !everFailed.has(course.code))
    .map((course) => course.code);

  const english = ENGLISH_COURSE_CODES.map((code) => ({
    code,
    name: curriculum.find((course) => course.code === code)?.name ?? code,
    isComplete: passed.has(code),
  }));
  const englishMissing = english.filter((course) => !course.isComplete).map((c) => c.code);

  const isEligible =
    englishMissing.length === 0 &&
    incompleteCourses.length === 0 &&
    failedCourses.length <= BACHELOR_MAX_FAILED_COURSES;

  let explanation;
  if (isEligible) {
    explanation = failedCourses.length
      ? `All English courses are complete and only ${failedCourses.length} semester 1–6 ${
          failedCourses.length === 1 ? 'course is' : 'courses are'
        } failed (${failedCourses.join(', ')}); up to ${BACHELOR_MAX_FAILED_COURSES} are allowed.`
      : 'All semester 1–6 courses and all English courses are complete.';
  } else {
    const problems = [];
    if (englishMissing.length)
      problems.push(`English courses not complete: ${englishMissing.join(', ')}`);
    if (failedCourses.length > BACHELOR_MAX_FAILED_COURSES)
      problems.push(
        `${failedCourses.length} failed semester 1–6 courses (${listCodes(failedCourses)}); at most ${BACHELOR_MAX_FAILED_COURSES} are allowed`,
      );
    if (incompleteCourses.length)
      problems.push(`Semester 1–6 courses not complete: ${listCodes(incompleteCourses)}`);
    explanation = `${problems.join('. ')}.`;
  }

  return {
    isEligible,
    explanation,
    requiredCount: required.length,
    completedCount: required.length - missing.length,
    english,
    failedCourses,
    incompleteCourses,
  };
}

/** REQ-59/60: bachelor-project eligibility from the student's whole history and curriculum. */
export async function getBachelorEligibility(student) {
  const major = student.studentProfile.major;
  const [results, curriculum] = await Promise.all([
    CourseResult.find({ student: student._id })
      .populate('course', 'code')
      .select('course status')
      .lean(),
    Course.find({ majors: major }).select('code name type recommendedSemester').lean(),
  ]);
  return bachelorEligibility(major, curriculum, results);
}

const SUMMARY_FIELDS = [
  'fullName',
  'email',
  'studentProfile.studentId',
  'studentProfile.studentType',
  'studentProfile.major',
  'studentProfile.currentSemester',
  'studentProfile.gpa',
  'studentProfile.completedHours',
  'studentProfile.academicStanding',
  'studentProfile.advisingReason',
  'studentProfile.assignedAdvisor',
  'studentProfile.workflowStatus',
  'studentProfile.blockingStep',
  'studentProfile.workflowUpdatedAt',
].join(' ');

/**
 * REQ-59: "On the GUC scale, probation is GPA 3.70 or above" (lower is better). The GPA decides;
 * the stored academicStanding is only used when there is no GPA yet (e.g. a first-term student).
 */
export function isOnProbation(profile = {}) {
  if (typeof profile.gpa === 'number') return profile.gpa >= PROBATION_GPA_THRESHOLD;
  return profile.academicStanding === ACADEMIC_STANDING.PROBATION;
}

/** REQ-59: the academic standing that follows from the GPA rule above. */
export function academicStandingOf(profile = {}) {
  return isOnProbation(profile) ? ACADEMIC_STANDING.PROBATION : ACADEMIC_STANDING.GOOD_STANDING;
}

/**
 * REQ-59: an advising student's advising reason, system-calculated credit-hour allowance,
 * schedule status and bachelor-project eligibility. Read only, for Advisors, Coordinators and
 * Administrators. The status is the derived workflow status (REQ-6): nobody sets it by hand.
 */
export async function getAdvisingSummary(studentId, viewer) {
  if (![ROLES.ADVISOR, ROLES.COORDINATOR, ROLES.ADMIN].includes(viewer?.role)) {
    throw new AppError(403, 'Only Advisors, Coordinators and Administrators can view this');
  }

  const student = await User.findOne({
    _id: studentId,
    role: ROLES.STUDENT,
    'studentProfile.studentType': STUDENT_TYPES.ADVISING,
  })
    .select(SUMMARY_FIELDS)
    .populate({ path: 'studentProfile.assignedAdvisor', select: 'fullName email' })
    .lean();
  if (!student) throw new AppError(404, 'Advising student not found');

  const profile = student.studentProfile;
  // REQ-59: probation students get 25% fewer hours (rounded up) and can't receive an increase
  const onProbation = isOnProbation(profile);
  const band = CREDIT_HOUR_ALLOWANCE.find(
    (entry) =>
      profile.currentSemester >= entry.fromSemester && profile.currentSemester <= entry.toSemester,
  );

  return {
    student: {
      _id: student._id,
      fullName: student.fullName,
      email: student.email,
      studentId: profile.studentId,
      major: profile.major,
      currentSemester: profile.currentSemester,
      gpa: profile.gpa ?? null,
      completedHours: profile.completedHours ?? 0,
      // REQ-59: shown standing follows the GPA rule, so it can never contradict the GPA
      academicStanding: academicStandingOf(profile),
      assignedAdvisor: profile.assignedAdvisor ?? null,
    },
    advisingReason: profile.advisingReason ?? null,
    creditHourAllowance: {
      allowed: creditHourAllowance(profile.currentSemester, onProbation),
      standard: creditHourAllowance(profile.currentSemester, false),
      isOnProbation: onProbation,
      canReceiveExtraHours: !onProbation,
      // JSON has no Infinity: "semester 8 and above" comes back as toSemester null
      fromSemester: band?.fromSemester ?? null,
      toSemester: band && Number.isFinite(band.toSemester) ? band.toSemester : null,
    },
    scheduleStatus: {
      workflowStatus: profile.workflowStatus,
      blockingStep: profile.blockingStep ?? null,
      updatedAt: profile.workflowUpdatedAt ?? null,
    },
    bachelorProject: await getBachelorEligibility(student),
  };
}
